import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, EntityManager, In, IsNull, Repository } from 'typeorm';
import { assignCrews } from '../domain/calendar/crew-rotation';
import { GeneratedShift } from '../domain/calendar/calendar.types';
import { instancesHash } from '../domain/calendar/schedule-metrics';
import { generateShifts } from '../domain/calendar/shift-generator';
import { addDays, datesInRange } from '../domain/calendar/wall-clock';
import { PlantClock } from '../domain/time/plant-clock';
import {
  asUnprocessable,
  invalid,
  isExclusionViolation,
} from './calendar-errors';
import { definitionOf, versionRuns } from './calendar-resolution';
import {
  asPlantClockUnprocessable,
  loadPlantZone,
} from './plant-clock.service';
import { CrewRotationsLoader } from './crew-rotations.loader';
import { CalendarVersion } from './entities/calendar-version.entity';
import { ShiftInstance } from './entities/shift-instance.entity';
import { Site } from './entities/site.entity';
import { shortenTransitionDays } from './transition-days';

/** A generated row before it is stored. */
export type InstanceRow = GeneratedShift & { calendarVersionId: string };

export interface MaterializeRequest {
  site: Site;
  unitIds: string[];
  /** operational dates, inclusive */
  from: string;
  to: string;
  /** dates from here on are regenerated (replaced when different); earlier dates are only gap-filled */
  replaceFrom: string | null;
  actorId: string | null;
}

export interface UnitMaterialization {
  unitId: string;
  from: string;
  to: string;
  insertedInstances: number;
  deletedInstances: number;
  /** dates whose stored instances already matched (idempotent regeneration) */
  unchangedDates: number;
  /** content hash of the unit's instances in the range after the run */
  hash: string;
  /** stored transition days shortened because the next date now starts earlier (P4 review #3) */
  shortenedDates: string[];
}

const INSERT_CHUNK = 500;

/**
 * Stores shift instances (plan 2.1 step 4): generates what the published versions say for each unit and
 * date, then per operational date either keeps the stored rows (past dates are immutable), fills a
 * missing date, or — from `replaceFrom` on — replaces the rows when their content hash differs. Equal
 * hashes write nothing, so regeneration is idempotent. A day start moved earlier shortens the transition day (the
 * stored date before the earlier start, even outside the range) instead of overlapping it (P4 review #3). One
 * transaction per unit under an advisory lock.
 */
@Injectable()
export class CalendarMaterializerService {
  constructor(
    @InjectRepository(ShiftInstance)
    private readonly instances: Repository<ShiftInstance>,
    private readonly rotations: CrewRotationsLoader,
  ) {}

  /** Production day "today" on the plant clock (Task 1.4): the plant zone and the day start in force. */
  today(clock: PlantClock, now: Date = new Date()): string {
    return clock.operationalDateAt(now);
  }

  /** Runs inside `manager`'s transaction when one is given (publication), else one per unit. */
  async materialize(
    request: MaterializeRequest,
    manager: EntityManager = this.instances.manager,
  ): Promise<UnitMaterialization[]> {
    const published = await this.publishedVersions(
      request.site,
      request.unitIds,
      manager,
    );
    const rotations = await this.rotations.forSite(request.site, manager);
    const plantZone = await asPlantClockUnprocessable(() =>
      loadPlantZone(manager, request.site.tenantId),
    );
    const results: UnitMaterialization[] = [];
    for (const unitId of request.unitIds) {
      const generated = asUnprocessable(() =>
        this.generate(published, unitId, { ...request, plantZone }),
      );
      const rows = assignCrews(generated, rotations);
      results.push(await this.store(manager, request, unitId, rows));
    }
    return results;
  }

  /** Instances the published versions give a unit for `[from, to]` in the plant zone, without storing anything. */
  generate(
    published: CalendarVersion[],
    unitId: string,
    range: { from: string; to: string; plantZone: string },
  ): InstanceRow[] {
    return versionRuns(published, unitId, range).flatMap((run) =>
      generateShifts(
        definitionOf(run.version, range.plantZone),
        run,
      ).instances.map((s) => ({
        ...s,
        calendarVersionId: run.version.id,
      })),
    );
  }

  /** Published site versions and unit overrides of the given units. */
  publishedVersions(
    site: Site,
    unitIds: string[],
    manager: EntityManager = this.instances.manager,
  ): Promise<CalendarVersion[]> {
    const where = [
      {
        tenantId: site.tenantId,
        siteId: site.id,
        unitId: IsNull(),
        state: 'published' as const,
      },
      ...(unitIds.length
        ? [
            {
              tenantId: site.tenantId,
              unitId: In(unitIds),
              state: 'published' as const,
            },
          ]
        : []),
    ];
    return manager.find(CalendarVersion, { where });
  }

  private async store(
    manager: EntityManager,
    request: MaterializeRequest,
    unitId: string,
    generated: InstanceRow[],
  ): Promise<UnitMaterialization> {
    try {
      return await manager.transaction((inner) =>
        this.storeUnit(inner, request, unitId, generated),
      );
    } catch (error: unknown) {
      if (!isExclusionViolation(error)) throw error;
      throw invalid(
        'INSTANCE_OVERLAP',
        'generated shifts would overlap stored shifts of the unit (e.g. a time zone change between versions)',
      );
    }
  }

  private async storeUnit(
    manager: EntityManager,
    request: MaterializeRequest,
    unitId: string,
    generated: InstanceRow[],
  ): Promise<UnitMaterialization> {
    await manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', [
      `shift_instances:${unitId}`,
    ]);
    const stored = await manager.find(ShiftInstance, {
      where: {
        unitId,
        localDate: Between(addDays(request.from, -1), addDays(request.to, 1)),
      },
      order: { utcStart: 'ASC' },
    });
    const inRange = stored.filter(
      (row) => row.localDate >= request.from && row.localDate <= request.to,
    );
    const own = shortenTransitionDays(generated).filter(isRow);
    const plan = withTransitions(
      planWrites(request, inRange, own),
      stored,
      request,
    );
    await writePlan(manager, plan, request, unitId);
    return {
      unitId,
      from: request.from,
      to: request.to,
      insertedInstances: plan.insert.length,
      deletedInstances: plan.deleteIds.length,
      unchangedDates: plan.unchangedDates,
      hash: instancesHash(plan.final),
      shortenedDates: plan.shortenedDates,
    };
  }
}

interface WritePlan {
  deleteIds: string[];
  insert: InstanceRow[];
  final: InstanceRow[];
  unchangedDates: number;
}

type InstanceEnd = Pick<InstanceRow, 'utcEnd' | 'localEnd' | 'utcOffsetEnd'>;

interface TransitionPlan extends WritePlan {
  /** stored rows that stay but end earlier */
  shorten: Array<{ id: string; end: InstanceEnd }>;
  shortenedDates: string[];
}

const isRow = <T>(row: T | null): row is T => row !== null;

/**
 * The transition rule over what stays stored (the dates on each side of the range and the kept dates) and what is
 * inserted (P4 review #3): a day start moved earlier shortens the earlier date instead of aborting with
 * INSTANCE_OVERLAP. A stored row is shortened in place (or deleted when nothing is left); an inserted row is
 * shortened before it is written.
 */
function withTransitions(
  plan: WritePlan,
  stored: ShiftInstance[],
  request: MaterializeRequest,
): TransitionPlan {
  const deleted = new Set(plan.deleteIds);
  const staying = stored.filter((row) => !deleted.has(row.id));
  const rows = [...staying.map(rowOf), ...plan.insert];
  const result = shortenTransitionDays(rows);
  const next: TransitionPlan = {
    ...plan,
    deleteIds: [...plan.deleteIds],
    insert: result.slice(staying.length).filter(isRow),
    shorten: [],
    shortenedDates: [],
  };
  staying.forEach((entity, i) => {
    const row = result[i];
    if (row === rows[i]) return;
    if (row === null) next.deleteIds.push(entity.id);
    else next.shorten.push({ id: entity.id, end: endOf(row) });
    next.shortenedDates.push(entity.localDate);
  });
  next.shortenedDates = [...new Set(next.shortenedDates)].sort();
  next.final = rowsInRange(result.filter(isRow), request);
  return next;
}

/** Deletes first, then the shortened rows, then the inserts: no write meets a row it replaces. */
async function writePlan(
  manager: EntityManager,
  plan: TransitionPlan,
  request: MaterializeRequest,
  unitId: string,
): Promise<void> {
  if (plan.deleteIds.length)
    await manager.delete(ShiftInstance, plan.deleteIds);
  for (const edit of plan.shorten) {
    await manager.update(ShiftInstance, edit.id, {
      ...edit.end,
      updatedBy: request.actorId,
    });
  }
  for (let i = 0; i < plan.insert.length; i += INSERT_CHUNK) {
    const chunk = plan.insert.slice(i, i + INSERT_CHUNK);
    await manager.insert(
      ShiftInstance,
      chunk.map((row) => toEntity(row, request, unitId)),
    );
  }
}

const endOf = (row: InstanceRow): InstanceEnd => ({
  utcEnd: row.utcEnd,
  localEnd: row.localEnd,
  utcOffsetEnd: row.utcOffsetEnd,
});

const rowsInRange = (rows: InstanceRow[], request: MaterializeRequest) =>
  rows
    .filter((r) => r.localDate >= request.from && r.localDate <= request.to)
    .sort((a, b) => a.utcStart.getTime() - b.utcStart.getTime());

/** Per date: keep (past or equal), fill (missing) or replace (from `replaceFrom`, when different). */
function planWrites(
  request: MaterializeRequest,
  stored: ShiftInstance[],
  generated: InstanceRow[],
): WritePlan {
  const storedByDate = groupByDate(stored.map(rowOf));
  const idsByDate = groupIds(stored);
  const generatedByDate = groupByDate(generated);
  const plan: WritePlan = {
    deleteIds: [],
    insert: [],
    final: [],
    unchangedDates: 0,
  };
  for (const date of datesInRange(request.from, request.to)) {
    const current = storedByDate.get(date) ?? [];
    const next = generatedByDate.get(date) ?? [];
    const replaceable =
      request.replaceFrom !== null && date >= request.replaceFrom;
    const missing = current.length === 0;
    if (
      (!replaceable && !missing) ||
      instancesHash(current) === instancesHash(next)
    ) {
      plan.final.push(...current);
      if (current.length || next.length) plan.unchangedDates += 1;
      continue;
    }
    plan.deleteIds.push(...(idsByDate.get(date) ?? []));
    plan.insert.push(...next);
    plan.final.push(...next);
  }
  return plan;
}

function groupByDate(rows: InstanceRow[]): Map<string, InstanceRow[]> {
  const map = new Map<string, InstanceRow[]>();
  for (const row of rows)
    map.set(row.localDate, [...(map.get(row.localDate) ?? []), row]);
  return map;
}

function groupIds(rows: ShiftInstance[]): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const row of rows)
    map.set(row.localDate, [...(map.get(row.localDate) ?? []), row.id]);
  return map;
}

/** Stored row in the generator's shape (for hashing and the final view). */
export function rowOf(entity: ShiftInstance): InstanceRow {
  return {
    calendarVersionId: entity.calendarVersionId,
    localDate: entity.localDate,
    shiftName: entity.shiftName,
    utcStart: new Date(entity.utcStart),
    utcEnd: new Date(entity.utcEnd),
    utcOffsetStart: entity.utcOffsetStart,
    utcOffsetEnd: entity.utcOffsetEnd,
    localStart: entity.localStart,
    localEnd: entity.localEnd,
    isExcluded: entity.isExcluded,
    exclusionKind: entity.exclusionKind,
    exclusionReason: entity.exclusionReason,
    crewId: entity.crewId,
  };
}

function toEntity(
  row: InstanceRow,
  request: MaterializeRequest,
  unitId: string,
): Partial<ShiftInstance> {
  return {
    ...row,
    tenantId: request.site.tenantId,
    unitId,
    createdBy: request.actorId,
    updatedBy: request.actorId,
  };
}
