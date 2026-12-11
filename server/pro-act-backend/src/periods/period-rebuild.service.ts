import { Injectable, Logger } from '@nestjs/common';
import { EntityManager, In } from 'typeorm';
import { addDays } from '../domain/calendar/wall-clock';
import { buildPeriods, InstancePiece } from '../domain/periods/period-builder';
import {
  BoundaryChange,
  CurrentPeriod,
  planRebuild,
  RebuildPlan,
} from '../domain/periods/rebuild-plan';
import { reviewDaysOf } from '../production-event/revisions/declared-day-items';
import { lockPeriod } from '../reconciliation/revision-access';
import type { Actor } from '../reconciliation/workflow-recorder';
import { ActualsJobsService } from './actuals-jobs.service';
import { approvedDayRefusal, dayBlockers } from './day-blockers';
import { syncKeptExclusions } from './exclusion-sync';
import { ProductionPeriod } from './entities/production-period.entity';
import { rederiveForSpans } from './event-day-rederive';
import { GrainOf, grainLookup, readGrains } from './period-grain-lookup';
import { insertPeriods } from './period-insert';
import { loadPiecesOfDates } from './period-pieces.loader';
import { retirePeriods } from './period-retirement';
import { SliceResolverService } from './slice-resolver.service';

export interface RebuildInput {
  tenantId: string;
  unitId: string;
  fromDate: string;
  /** exclusive; null = every later date that has a current period */
  toDate: string | null;
  reason: string;
  /** a cadence switch refuses a blocked date (422); a calendar republish keeps it */
  onApproved: 'refuse' | 'skip';
  actor: Actor;
}

export interface RebuildResult {
  fromDate: string;
  toDate: string | null;
  retiredPeriods: number;
  createdPeriods: number;
  keptDates: string[];
  rebuiltDates: string[];
  boundaryChanges: BoundaryChange[];
}

interface PeriodRow {
  id: string;
  local_date: string;
  grain: CurrentPeriod['grain'];
  utc_start: Date;
  utc_end: Date;
  is_excluded: boolean;
  exclusion_kind: string | null;
}

/**
 * Rebuilds a unit's periods over operational dates (P4 4.5, T07, T08) after a PLA cadence switch or a calendar
 * republish: under the materializer's tenant lock, each current period of the range is locked (`lockPeriod`, id
 * order) before the blockers are read (A20). A blocked date (approved revision, approved or proposed actuals
 * adjustment, open data hold, A21) refuses the whole rebuild with 422 `CADENCE_DAY_APPROVED`, or is kept; so is, by
 * the same mode, a date no approved `loss_accounting` version covers (422 POLICY_NOT_APPROVED, or kept). The other
 * dates are compared with what the calendar and the cadence ask for (`planRebuild`): changed ones have their periods
 * retired and the new ones inserted (clipped next to a period that stays, A19), with slices and a queued recompute;
 * a kept date's periods keep their ids but take their exclusion from the current pieces (T04, `syncKeptExclusions`)
 * and get a recompute too, so an approved one raises a restatement proposal (decision 3). The comparison key holds
 * the exclusion, so a removed or added holiday rebuilds an unblocked date. Events of
 * the rebuilt dates are dated again (B01) and their declared losses reviewed again (P4 4.7: a grain item the switch
 * fixes is resolved). Dates without a current period are left to the sweep.
 */
@Injectable()
export class PeriodRebuildService {
  private readonly logger = new Logger(PeriodRebuildService.name);

  constructor(
    private readonly slices: SliceResolverService,
    private readonly jobs: ActualsJobsService,
  ) {}

  async rebuildDays(
    manager: EntityManager,
    input: RebuildInput,
  ): Promise<RebuildResult> {
    await manager.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [
      `production_periods:${input.tenantId}`,
    ]);
    const nearby = await currentNear(manager, input);
    const inRange = nearby.filter((p) => inside(input, p.localDate));
    const dates = [...new Set(inRange.map((p) => p.localDate))].sort();
    if (dates.length === 0) return emptyResult(input);
    for (const id of inRange.map((p) => p.id).sort()) {
      await lockPeriod(manager, id);
    }
    const blockers = await dayBlockers(manager, input);
    if (blockers.length > 0 && input.onApproved === 'refuse') {
      throw approvedDayRefusal(blockers);
    }
    const kept = new Set(blockers.map((blocker) => blocker.date));
    const plan = await this.plan(manager, input, { dates, kept, nearby });
    const created = await this.apply(manager, input, plan);
    await syncKeptExclusions(manager, { ...input, dates: [...kept] });
    const keptIds = inRange.filter((p) => kept.has(p.localDate));
    await this.queue(manager, input, [...created, ...keptIds.map((p) => p.id)]);
    const result = resultOf(input, plan, {
      created: created.length,
      kept: [...kept].sort(),
    });
    this.log(input, result);
    return result;
  }

  private async plan(
    manager: EntityManager,
    input: RebuildInput,
    scope: { dates: string[]; kept: Set<string>; nearby: CurrentPeriod[] },
  ): Promise<RebuildPlan> {
    const { dates } = scope;
    const pieces = (
      await loadPiecesOfDates(manager, {
        tenantId: input.tenantId,
        unitId: input.unitId,
        fromDate: dates[0],
        toDate: addDays(dates[dates.length - 1], 1),
      })
    ).filter((piece) => dates.includes(piece.localDate));
    const grainOf = await this.grains(manager, input, pieces, scope.kept);
    return planRebuild({
      dates,
      kept: scope.kept,
      current: scope.nearby,
      desired: buildPeriods(pieces, grainOf),
    });
  }

  /** The grain of the dates; a date no loss accounting version covers refuses the rebuild, or joins the kept ones. */
  private async grains(
    manager: EntityManager,
    input: RebuildInput,
    pieces: InstancePiece[],
    kept: Set<string>,
  ): Promise<GrainOf> {
    if (input.onApproved === 'refuse')
      return grainLookup(manager, input.tenantId, pieces);
    const { grainOf, uncovered } = await readGrains(
      manager,
      input.tenantId,
      pieces,
    );
    for (const piece of uncovered) kept.add(piece.localDate);
    return grainOf;
  }

  /** Retires the changed dates' periods, inserts the new ones with their slices, re-dates the events; new ids. */
  private async apply(
    manager: EntityManager,
    input: RebuildInput,
    plan: RebuildPlan,
  ): Promise<string[]> {
    if (plan.rebuilt.length === 0) return [];
    await retirePeriods(manager, {
      tenantId: input.tenantId,
      periodIds: plan.rebuilt.flatMap((d) => d.retire.map((p) => p.id)),
      reason: input.reason,
      actor: input.actor,
    });
    const inserted = await insertPeriods(
      manager,
      input.tenantId,
      plan.rebuilt.flatMap((d) => d.insert),
    );
    const ids = inserted.map((row) => row.id);
    const created = ids.length
      ? await manager.find(ProductionPeriod, { where: { id: In(ids) } })
      : [];
    await this.slices.resolve(manager, created);
    await rederiveForSpans(manager, input.tenantId, [
      ...plan.rebuilt.flatMap((d) => d.retire.map((p) => spanOf(input, p))),
      ...created,
    ]);
    await reviewDaysOf(
      manager,
      input.tenantId,
      plan.rebuilt.map((d) => ({
        unitId: input.unitId,
        localDate: d.localDate,
      })),
    );
    return ids;
  }

  private async queue(
    manager: EntityManager,
    input: RebuildInput,
    periodIds: string[],
  ): Promise<void> {
    if (periodIds.length === 0) return;
    const trigger =
      input.onApproved === 'refuse' ? 'cadence_switch' : 'calendar_regenerated';
    await this.jobs.enqueueIds(manager, input.tenantId, periodIds, trigger);
  }

  private log(input: RebuildInput, result: RebuildResult): void {
    for (const change of result.boundaryChanges) {
      this.logger.warn(
        `Unit ${input.unitId} ${change.localDate}: ${change.kind} ${change.seconds} s next to a period that stays (${input.reason})`,
      );
    }
    this.logger.log(
      `Unit ${input.unitId} rebuilt ${result.rebuiltDates.length} date(s): ${result.retiredPeriods} period(s) retired, ` +
        `${result.createdPeriods} created, kept ${result.keptDates.join(', ') || 'none'} (${input.reason})`,
    );
  }
}

const inside = (input: RebuildInput, date: string) =>
  date >= input.fromDate && (input.toDate === null || date < input.toDate);

const spanOf = (input: RebuildInput, period: CurrentPeriod) => ({
  unitId: input.unitId,
  localDate: period.localDate,
  utcStart: period.utcStart,
  utcEnd: period.utcEnd,
});

/** The unit's current periods of the range and of the date on each side of it. Uses IDX_production_periods_tenant_date. */
async function currentNear(
  manager: EntityManager,
  input: RebuildInput,
): Promise<CurrentPeriod[]> {
  const rows = await manager.query<PeriodRow[]>(
    `SELECT "id", to_char("local_date", 'YYYY-MM-DD') AS "local_date", "grain", "utc_start", "utc_end",
            "is_excluded", "exclusion_kind"
       FROM "current_production_periods"
      WHERE "tenant_id" = $1 AND "unit_id" = $2 AND "local_date" >= $3::date
        AND ($4::date IS NULL OR "local_date" <= $4::date)
      ORDER BY "utc_start"`,
    [input.tenantId, input.unitId, addDays(input.fromDate, -1), input.toDate],
  );
  return rows.map((row) => ({
    id: row.id,
    localDate: row.local_date,
    grain: row.grain,
    utcStart: new Date(row.utc_start),
    utcEnd: new Date(row.utc_end),
    isExcluded: row.is_excluded,
    exclusionKind: row.exclusion_kind,
  }));
}

function emptyResult(input: RebuildInput): RebuildResult {
  return {
    fromDate: input.fromDate,
    toDate: input.toDate,
    retiredPeriods: 0,
    createdPeriods: 0,
    keptDates: [],
    rebuiltDates: [],
    boundaryChanges: [],
  };
}

function resultOf(
  input: RebuildInput,
  plan: RebuildPlan,
  counts: { created: number; kept: string[] },
): RebuildResult {
  return {
    ...emptyResult(input),
    retiredPeriods: plan.rebuilt.reduce((n, d) => n + d.retire.length, 0),
    createdPeriods: counts.created,
    keptDates: counts.kept,
    rebuiltDates: plan.rebuilt.map((d) => d.localDate),
    boundaryChanges: plan.boundaryChanges,
  };
}
