import { ConflictException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { CalendarVersion } from '../../calendar/entities/calendar-version.entity';
import {
  addDays,
  formatLocal,
  normalizeTime,
} from '../../domain/calendar/wall-clock';
import { zoneOffsetAt } from '../../domain/calendar/zone-timeline';
import { PlantClock } from '../../domain/time/plant-clock';
import {
  deletePeriods,
  HAS_HISTORY,
} from './loss-accounting-period-retirement';

/** Name of the one shift of the daily calendar. */
export const DAILY_SHIFT_NAME = 'Day';

/**
 * Written to `republish_reason` of every calendar version this path creates (the table has no notes
 * column; publishing a draft leaves the field as it is): only versions carrying it are reused as an
 * orphan draft or treated as this path's own daily calendar.
 */
export const DAILY_CALENDAR_MARKER = 'loss_accounting daily calendar';

/** Where the daily calendar of a day-grain approval takes over from the old calendar. */
export interface DailySwitch {
  /** first operational date of the daily calendar */
  date: string;
  /** its first instant: the start of production day `date` on the plant clock */
  start: Date;
}

/** The units of a switch and the plant clock that names its production days (Task 1.5: the calendar's day start). */
export interface SwitchScope {
  tenantId: string;
  unitIds: string[];
  clock: PlantClock;
}

/** Old-calendar rows of the scope from the switch on; `calendarVersionId` = the daily version (kept). */
export interface SwitchCut {
  tenantId: string;
  unitIds: string[];
  start: Date;
  calendarVersionId: string;
}

export interface InstanceCut {
  removedInstances: number;
  clippedInstances: number;
}

export interface PeriodCut {
  retired: number;
  clippedPeriods: number;
}

/**
 * The first production-day start on or after the effective date that is not before the end of the last
 * period of the scope with calculation history or an approved revision: the daily calendar never cuts a
 * period that cannot be deleted. Open, never calculated periods and instances without a period do not
 * push it. Days and their starts are the plant clock's (the calendar version in force owns the day start).
 */
export async function switchOf(
  manager: EntityManager,
  scope: SwitchScope,
  fromDate: string,
): Promise<DailySwitch> {
  const startOf = (date: string) => scope.clock.dayWindow(date).start;
  const earliest = startOf(fromDate);
  const [row] = await manager.query<Array<{ last: Date | null }>>(
    `SELECT max(p."utc_end") AS "last" FROM "production_periods" p
      WHERE p."tenant_id" = $1 AND p."unit_id" = ANY($2::uuid[]) AND p."utc_end" > $3 AND ${HAS_HISTORY}`,
    [scope.tenantId, scope.unitIds, earliest],
  );
  if (!row?.last) return { date: fromDate, start: earliest };
  const last = new Date(row.last);
  const day = scope.clock.operationalDateAt(last);
  const start = startOf(day);
  if (start.getTime() >= last.getTime()) return { date: day, start };
  const next = addDays(day, 1);
  return { date: next, start: startOf(next) };
}

/** Site scope: the units without a unit override from `fromDate` on (an override keeps its own calendar). */
export async function unitsOnSiteCalendar(
  manager: EntityManager,
  scope: { tenantId: string; unitIds: string[] },
  fromDate: string,
): Promise<string[]> {
  const rows = await manager.query<Array<{ unit_id: string }>>(
    `SELECT DISTINCT "unit_id" FROM "calendar_versions"
      WHERE "tenant_id" = $1 AND "unit_id" = ANY($2::uuid[]) AND "state" = 'published'
        AND ("effective_to" IS NULL OR "effective_to" > $3::date)`,
    [scope.tenantId, scope.unitIds, fromDate],
  );
  const overridden = new Set(rows.map((row) => row.unit_id));
  return scope.unitIds.filter((id) => !overridden.has(id));
}

/** An instance whose period has calculation history (never removed or clipped). */
const INSTANCE_CALCULATED = `EXISTS (SELECT 1 FROM "production_periods" p
  WHERE p."shift_instance_id" = si."id" AND ${HAS_HISTORY})`;

/**
 * In the approval transaction, after `cutPeriods` and before the daily calendar is published (under the
 * materializer's per-unit lock): old-calendar instances that start at or after the switch are removed,
 * and the one crossing it ends there, so the daily instances fit without overlap. An instance whose
 * period has calculation history is never touched.
 */
export async function cutInstances(
  manager: EntityManager,
  cut: SwitchCut & { zone: string; actorId: string | null },
): Promise<InstanceCut> {
  for (const unitId of [...cut.unitIds].sort()) {
    await manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', [
      `shift_instances:${unitId}`,
    ]);
  }
  const params = [cut.tenantId, cut.unitIds, cut.start, cut.calendarVersionId];
  const scope = `si."tenant_id" = $1 AND si."unit_id" = ANY($2::uuid[]) AND si."calendar_version_id" <> $4
    AND NOT ${INSTANCE_CALCULATED}`;
  const [, removed] = await manager.query<[unknown, number]>(
    `DELETE FROM "shift_instances" si WHERE ${scope} AND si."utc_start" >= $3`,
    params,
  );
  const offsetEnd = zoneOffsetAt(cut.zone, new Date(cut.start.getTime() - 1));
  const [, clipped] = await manager.query<[unknown, number]>(
    `UPDATE "shift_instances" si SET "utc_end" = $3, "utc_offset_end" = $5, "local_end" = $6,
            "updated_by" = $7, "updated_at" = now(), "row_version" = "row_version" + 1
      WHERE ${scope} AND si."utc_start" < $3 AND si."utc_end" > $3`,
    [
      ...params,
      offsetEnd,
      formatLocal(cut.start.getTime(), offsetEnd),
      cut.actorId,
    ],
  );
  return { removedInstances: removed, clippedInstances: clipped };
}

interface PeriodAtSwitch {
  id: string;
  crossing: boolean;
  history: boolean;
}

/**
 * First step of the switch, in the approval transaction before anything else is written: locks the
 * old-calendar periods from the switch on (a calculation cannot start on them until the approval ends)
 * and 409s when one has calculation history (gained since the switch was placed after the last one) —
 * nothing has changed then. Otherwise the periods that start at or after the switch are retired (as
 * `retireOpenPeriods` does) and the one crossing it ends there with its slices.
 */
export async function cutPeriods(
  manager: EntityManager,
  cut: SwitchCut,
): Promise<PeriodCut> {
  const rows = await manager.query<PeriodAtSwitch[]>(
    `SELECT p."id", p."utc_start" < $3 AS "crossing", ${HAS_HISTORY} AS "history"
       FROM "production_periods" p
      WHERE p."tenant_id" = $1 AND p."unit_id" = ANY($2::uuid[]) AND p."utc_end" > $3
        AND p."calendar_version_id" IS DISTINCT FROM $4
      FOR UPDATE OF p`,
    [cut.tenantId, cut.unitIds, cut.start, cut.calendarVersionId],
  );
  if (rows.some((row) => row.history)) {
    throw new ConflictException({
      code: 'SWITCH_CROSSES_CALCULATION',
      message:
        'a period after the start of the daily calendar was calculated meanwhile; approve again to place the daily calendar after it',
    });
  }
  const retire = rows.filter((row) => !row.crossing).map((row) => row.id);
  const clip = rows.filter((row) => row.crossing).map((row) => row.id);
  if (retire.length > 0) await deletePeriods(manager, retire);
  if (clip.length > 0) await clipPeriods(manager, clip, cut.start);
  return { retired: retire.length, clippedPeriods: clip.length };
}

async function clipPeriods(
  manager: EntityManager,
  periodIds: string[],
  end: Date,
): Promise<void> {
  await manager.query(
    `DELETE FROM "period_product_slices" WHERE "period_id" = ANY($1::uuid[]) AND "window_from" >= $2`,
    [periodIds, end],
  );
  await manager.query(
    `UPDATE "period_product_slices" SET "window_to" = $2 WHERE "period_id" = ANY($1::uuid[]) AND "window_to" > $2`,
    [periodIds, end],
  );
  await manager.query(
    `UPDATE "production_periods" SET "utc_end" = $2, "updated_at" = now(), "row_version" = "row_version" + 1
      WHERE "id" = ANY($1::uuid[])`,
    [periodIds, end],
  );
}

type DailyShapeFields = Pick<
  CalendarVersion,
  'shiftTemplates' | 'operationalDayStart'
>;

/** The day start of a version shaped as a daily calendar (one 24 h shift per day from its day start), else null. */
export function dailyDayStartOf(version: DailyShapeFields): string | null {
  const [template] = version.shiftTemplates;
  const dayStart = normalizeTime(version.operationalDayStart);
  const daily =
    version.shiftTemplates.length === 1 &&
    !template.daysOfWeek &&
    template.startLocal === template.endLocal &&
    normalizeTime(template.startLocal) === dayStart;
  return daily ? dayStart : null;
}

/** One 24 h shift per day from `dayStart`: the shape of the daily calendar. */
export function isDailyShape(
  version: DailyShapeFields,
  dayStart: string,
): boolean {
  return dailyDayStartOf(version) === dayStart;
}

/**
 * A draft this path created (marker) that still has the daily shape: left behind by a failed approval,
 * it is reused instead of creating another. Hand-made drafts carry no marker and are never touched.
 */
export function isDailyDraft(
  version: CalendarVersion,
  dayStart: string,
): boolean {
  const empty = (list: unknown[] | null | undefined) => !list?.length;
  return (
    version.state === 'draft' &&
    version.republishReason === DAILY_CALENDAR_MARKER &&
    version.effectiveTo === null &&
    version.shiftTemplates.length === 1 &&
    version.shiftTemplates[0].name === DAILY_SHIFT_NAME &&
    isDailyShape(version, dayStart) &&
    empty(version.workingIntervals) &&
    empty(version.holidays) &&
    empty(version.exclusions)
  );
}

/**
 * This path's own daily calendar (marker) for exactly the scope (unit override, or site when
 * `scopeUnitId` is null): published, open-ended, daily-shaped (whatever its day start, Task 1.5 fix round 1),
 * starting on or after `date`. A switch approved earlier can start after the next version's effective date
 * (it is placed after the last calculated period); a version that changes neither grain nor scope adopts it.
 */
export function pendingDailyCalendar(
  published: CalendarVersion[],
  scope: { scopeUnitId: string | null },
  date: string,
): CalendarVersion | null {
  const found = published.filter(
    (v) =>
      v.state === 'published' &&
      v.unitId === scope.scopeUnitId &&
      v.republishReason === DAILY_CALENDAR_MARKER &&
      v.effectiveTo === null &&
      v.effectiveFrom >= date &&
      dailyDayStartOf(v) !== null,
  );
  return found.sort((a, b) => b.version - a.version)[0] ?? null;
}
