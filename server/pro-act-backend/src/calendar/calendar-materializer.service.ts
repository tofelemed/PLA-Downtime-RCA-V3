import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, EntityManager, In, IsNull, Repository } from 'typeorm';
import { assignCrews } from '../domain/calendar/crew-rotation';
import { GeneratedShift } from '../domain/calendar/calendar.types';
import { instancesHash } from '../domain/calendar/schedule-metrics';
import { generateShifts } from '../domain/calendar/shift-generator';
import { addDays } from '../domain/calendar/wall-clock';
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
import { planUnitWrites, type TransitionPlan } from './instance-write-plan';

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

/** the shared rows of every unit that follows the site calendar (no published version of its own) */
const SITE_CALENDAR = 'site';
const INSERT_CHUNK = 500;
/** ids per DELETE (well under the 65 535 bind parameters of one statement) */
const DELETE_CHUNK = 1000;

/**
 * Stores shift instances (plan 2.1 step 4): generates what the published versions say for each unit and
 * date, then per operational date either keeps the stored rows (past dates are immutable), fills a
 * missing date, or — from `replaceFrom` on — replaces the rows when their content hash differs. Equal
 * hashes write nothing, so regeneration is idempotent. A day start moved earlier shortens the transition day (the
 * stored date before the earlier start, even outside the range) instead of overlapping it (P4 review #3). One
 * transaction for all units, each under its advisory lock.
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

  /** Runs inside `manager`'s transaction when one is given (publication), else in one of its own. */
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
    // units without a version of their own get the site calendar's rows: generated and crewed once, then shared
    const byCalendar = new Map<string, InstanceRow[]>();
    const generated = new Map<string, InstanceRow[]>();
    for (const unitId of request.unitIds) {
      const key = published.some((v) => v.unitId === unitId)
        ? unitId
        : SITE_CALENDAR;
      let rows = byCalendar.get(key);
      if (!rows) {
        const own = asUnprocessable(() =>
          this.generate(published, unitId, { ...request, plantZone }),
        );
        rows = assignCrews(own, rotations);
        byCalendar.set(key, rows);
      }
      generated.set(unitId, rows);
    }
    return this.storeAll(manager, request, generated);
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

  /**
   * All units in one transaction (each under its advisory lock, taken in one order): their stored rows in one read,
   * the per-unit plans in memory, then one pass of deletes, shortened rows and inserts. A plant of many units writes
   * in a few statements instead of a transaction per unit.
   */
  private async storeAll(
    manager: EntityManager,
    request: MaterializeRequest,
    generated: Map<string, InstanceRow[]>,
  ): Promise<UnitMaterialization[]> {
    try {
      return await manager.transaction((inner) =>
        this.storeUnits(inner, request, generated),
      );
    } catch (error: unknown) {
      if (!isExclusionViolation(error)) throw error;
      throw invalid(
        'INSTANCE_OVERLAP',
        'generated shifts would overlap stored shifts of the unit (e.g. a time zone change between versions)',
      );
    }
  }

  private async storeUnits(
    manager: EntityManager,
    request: MaterializeRequest,
    generated: Map<string, InstanceRow[]>,
  ): Promise<UnitMaterialization[]> {
    const unitIds = [...generated.keys()];
    if (unitIds.length === 0) return [];
    await lockUnits(manager, unitIds);
    const stored = groupByUnit(
      await manager.find(ShiftInstance, {
        where: {
          unitId: In(unitIds),
          localDate: Between(addDays(request.from, -1), addDays(request.to, 1)),
        },
        order: { utcStart: 'ASC' },
      }),
    );
    const plans = unitIds.map((unitId) => ({
      unitId,
      plan: planUnitWrites(
        request,
        stored.get(unitId) ?? [],
        generated.get(unitId) ?? [],
      ),
    }));
    await writePlans(manager, plans, request);
    return plans.map(({ unitId, plan }) => ({
      unitId,
      from: request.from,
      to: request.to,
      insertedInstances: plan.insert.length,
      deletedInstances: plan.deleteIds.length,
      unchangedDates: plan.unchangedDates,
      hash: instancesHash(plan.final),
      shortenedDates: plan.shortenedDates,
    }));
  }
}

/** The units' advisory locks in one statement, in a fixed order (no two runs wait on each other the other way round). */
async function lockUnits(
  manager: EntityManager,
  unitIds: string[],
): Promise<void> {
  const keys = [...new Set(unitIds)]
    .map((id) => `shift_instances:${id}`)
    .sort();
  await manager.query(
    'SELECT pg_advisory_xact_lock(hashtext(k)) FROM (SELECT k FROM unnest($1::text[]) AS k ORDER BY k) AS ordered',
    [keys],
  );
}

function groupByUnit(rows: ShiftInstance[]): Map<string, ShiftInstance[]> {
  const map = new Map<string, ShiftInstance[]>();
  for (const row of rows) {
    const list = map.get(row.unitId);
    if (list) list.push(row);
    else map.set(row.unitId, [row]);
  }
  return map;
}

/** Deletes first, then the shortened rows, then the inserts: no write meets a row it replaces. */
async function writePlans(
  manager: EntityManager,
  plans: Array<{ unitId: string; plan: TransitionPlan }>,
  request: MaterializeRequest,
): Promise<void> {
  const deleteIds = plans.flatMap(({ plan }) => plan.deleteIds);
  for (let i = 0; i < deleteIds.length; i += DELETE_CHUNK)
    await manager.delete(ShiftInstance, deleteIds.slice(i, i + DELETE_CHUNK));
  for (const edit of plans.flatMap(({ plan }) => plan.shorten)) {
    await manager.update(ShiftInstance, edit.id, {
      ...edit.end,
      updatedBy: request.actorId,
    });
  }
  const inserts = plans.flatMap(({ unitId, plan }) =>
    plan.insert.map((row) => toEntity(row, request, unitId)),
  );
  for (let i = 0; i < inserts.length; i += INSERT_CHUNK)
    await manager.insert(ShiftInstance, inserts.slice(i, i + INSERT_CHUNK));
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
