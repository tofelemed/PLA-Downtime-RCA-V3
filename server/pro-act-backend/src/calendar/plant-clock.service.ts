import { Injectable } from '@nestjs/common';
import { InjectEntityManager } from '@nestjs/typeorm';
import { EntityManager } from 'typeorm';
import { Clock } from '../common/clock/clock';
import {
  RequestContext,
  requireTenantId,
} from '../common/context/request-context';
import { appConfig } from '../config/app-config';
import { PlantCalendar } from '../domain/calendar/plant-month';
import { datesInRange, daysBetween } from '../domain/calendar/wall-clock';
import { WeekStart } from '../domain/calendar/week-start';
import { isValidTimeZone } from '../domain/calendar/zone-timeline';
import { DayStartVersion } from '../domain/time/day-start-resolution';
import { PlantClock } from '../domain/time/plant-clock';
import { PlantClockError } from '../domain/time/plant-clock-error';
import { PlantClockQueryDto } from '../v2/calendars/plant-clock-v2.dto';
import {
  PlantClockRangeV2View,
  PlantClockV2View,
  toPlantClockView,
  toWindowView,
} from '../v2/calendars/plant-clock-v2.view';
import { invalid, notFound } from './calendar-errors';

interface PlantRow {
  timezone: string | null;
  week_start: WeekStart;
  weekend_days: number[];
  calendar_system: PlantCalendar;
}

interface DayStartRow {
  id: string;
  version: number;
  effectiveFrom: string;
  effectiveTo: string | null;
  dayStart: string;
}

const PLANT_SQL = `SELECT "timezone", "week_start", "weekend_days", "calendar_system" FROM "tenants" WHERE "id" = $1`;

// `to_char` gives the same text whatever the session zone, and `HH:mm` as the views show it (A12)
const DAY_STARTS_SQL = `SELECT v."id", v."version",
       to_char(v."effective_from"::timestamp, 'YYYY-MM-DD') AS "effectiveFrom",
       to_char(v."effective_to"::timestamp, 'YYYY-MM-DD') AS "effectiveTo",
       to_char(v."operational_day_start", 'HH24:MI') AS "dayStart"
  FROM "calendar_versions" v
  JOIN "sites" s ON s."id" = v."site_id" AND s."tenant_id" = v."tenant_id" AND s."is_default"
 WHERE v."tenant_id" = $1 AND v."unit_id" IS NULL AND v."state" = 'published'
 ORDER BY v."effective_from", v."version"`;

const toDayStart = (row: DayStartRow): DayStartVersion => ({
  calendarVersionId: row.id,
  version: row.version,
  effectiveFrom: row.effectiveFrom,
  effectiveTo: row.effectiveTo,
  dayStart: row.dayStart,
});

/** The plant's zone when it is a valid IANA name; otherwise `PLANT_TIMEZONE_MISSING` (A17b). */
function validZone(timezone: string | null): string {
  if (!timezone || !isValidTimeZone(timezone)) {
    throw new PlantClockError(
      'PLANT_TIMEZONE_MISSING',
      'the plant has no valid IANA time zone; set it in Plant settings',
    );
  }
  return timezone;
}

/**
 * The plant's time zone alone (Task 1.4: the plant owns it; sites and calendar versions store none since P8 8.2c),
 * for code that needs no production day. Refused like `loadPlantClock` when the plant has no valid zone.
 */
export async function loadPlantZone(
  manager: EntityManager,
  tenantId: string,
): Promise<string> {
  const [plant] = await manager.query<Array<Pick<PlantRow, 'timezone'>>>(
    `SELECT "timezone" FROM "tenants" WHERE "id" = $1`,
    [tenantId],
  );
  if (!plant) throw notFound('plant');
  return validZone(plant.timezone);
}

/**
 * The plant clock of a tenant (Task 1.3): the tenant's zone, week start, weekend days and month calendar,
 * and the published site versions of its default site (their day starts). A tenant without a valid IANA
 * zone is refused at load (`PLANT_TIMEZONE_MISSING`, A17b); one without a published calendar loads a clock
 * that refuses production-day questions.
 */
export async function loadPlantClock(
  manager: EntityManager,
  tenantId: string,
): Promise<PlantClock> {
  const [plant] = await manager.query<PlantRow[]>(PLANT_SQL, [tenantId]);
  if (!plant) throw notFound('plant');
  const timeZone = validZone(plant.timezone);
  const rows = await manager.query<DayStartRow[]>(DAY_STARTS_SQL, [tenantId]);
  return new PlantClock({
    timeZone,
    weekStart: plant.week_start,
    weekendDays: plant.weekend_days,
    calendarSystem: plant.calendar_system,
    dayStarts: rows.map(toDayStart),
  });
}

/** Runs plant-clock work and turns its refusals, thrown or rejected, into 422 with their code (B-1.3 d). */
export async function asPlantClockUnprocessable<T>(
  work: () => T | Promise<T>,
): Promise<T> {
  try {
    return await work();
  } catch (error: unknown) {
    if (error instanceof PlantClockError) {
      throw invalid(error.code, error.message);
    }
    throw error;
  }
}

const invalidRange = (message: string) =>
  invalid('INVALID_DATE_RANGE', message);

/** The asked range of production days (both dates inclusive), or null when none is asked. */
function rangeView(
  clock: PlantClock,
  query: PlantClockQueryDto,
): PlantClockRangeV2View | null {
  const { fromDate, toDate } = query;
  if (!fromDate && !toDate) return null;
  if (!fromDate || !toDate) {
    throw invalidRange('give both fromDate and toDate, or neither');
  }
  if (toDate < fromDate) throw invalidRange('toDate is before fromDate');
  const maxDays = appConfig().REPORT_MAX_WINDOW_DAYS;
  if (daysBetween(fromDate, toDate) + 1 > maxDays) {
    throw invalidRange(`a range covers at most ${maxDays} days`);
  }
  const days = datesInRange(fromDate, toDate).map((date) => ({
    date,
    ...toWindowView(clock.dayWindow(date)),
  }));
  const { start } = days[0];
  const { end } = days[days.length - 1];
  return { fromDate, toDate, start, end, days };
}

/** The plant clock for services (`forTenant`) and for `GET /v2/plant-clock` (`view`). No cache (YAGNI). */
@Injectable()
export class PlantClockService {
  constructor(
    @InjectEntityManager() private readonly manager: EntityManager,
    private readonly clock: Clock,
  ) {}

  forTenant(tenantId: string): Promise<PlantClock> {
    return loadPlantClock(this.manager, tenantId);
  }

  /** The plant clock of the caller's plant at `query.at` (default now), with the asked range. */
  async view(
    context: RequestContext,
    query: PlantClockQueryDto,
  ): Promise<PlantClockV2View> {
    const tenantId = requireTenantId(context);
    const at = query.at ? new Date(query.at) : this.clock.now();
    return asPlantClockUnprocessable(async () => {
      const clock = await this.forTenant(tenantId);
      return toPlantClockView(clock, at, rangeView(clock, query));
    });
  }
}
