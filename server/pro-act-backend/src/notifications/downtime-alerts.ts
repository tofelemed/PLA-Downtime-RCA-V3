import { EntityManager } from 'typeorm';
import {
  longStopKey,
  reachedLevel,
  uncodedBacklogKey,
} from '../domain/notifications/work-reminders';
import { HolderCache, NotificationRow } from './notification-rows';
import { WorkReminderPolicy } from '../domain/notifications/work-reminder-policy';
import { plural } from '../common/helpers/plural';
import {
  STOP_CANDIDATE_SQL,
  STOP_OCCURRENCE_SQL,
  UNPLANNED_STOP_SQL,
} from '../domain/reliability/stop-definition';

/** Item 6: who codes stops of a unit, and who is told about a stop that keeps running. */
export const BACKLOG_ROLES = ['operator', 'production_engineer'] as const;
export const LONG_STOP_ROLES = [
  'production_engineer',
  'manager_approver',
] as const;

/**
 * D-P7-4: a long-stop alert is about an unplanned (or not yet classified) stop; the uncoded backlog about every stop
 * of any class (OD8) whose occurrence reaches the unit's micro-stop threshold — micro-stops are never coded by hand.
 * `work-item-resolution-sql.ts` resolves and refreshes with the same text.
 */
const UNPLANNED = UNPLANNED_STOP_SQL('e');
export const BACKLOG_STOP = `${STOP_CANDIDATE_SQL('e')} AND ${STOP_OCCURRENCE_SQL('e')}`;

interface OpenStopRow {
  id: string;
  unit_id: string;
  unit_name: string | null;
  start: Date;
}

/** Open unplanned stops running past the first level (IDX_production_events_open_start). */
const OPEN_STOPS_SQL = `SELECT e."id"::text AS "id", e."unit_id"::text AS "unit_id", u."name" AS "unit_name", e."start_time" AS "start"
  FROM "production_events" e LEFT JOIN "units" u ON u."id" = e."unit_id"
 WHERE e."end_time" IS NULL AND e."physical_state" = 'open' AND e."tenant_id" = $1
   AND e."start_time" >= $2 AND e."start_time" <= $3 AND ${UNPLANNED}
 ORDER BY e."start_time", e."id"`;

interface BacklogRow {
  unit_id: string;
  unit_name: string | null;
  local_date: string;
  stops: number;
  uncoded_seconds: number;
  oldest_end: Date;
}

/**
 * Closed uncoded stops (any class, micro-stops left out) that ended at least the first level ago, per unit and plant production day:
 * the day of the unit's period holding the stop's start, else the production day of the start on the plant
 * clock (`plant_operational_date`, Task 1.7: 04:00 before a 06:00 day start is the day before). A stop whose
 * day cannot be named (no published site calendar) is skipped. Uses IDX_production_events_uncoded_stops and
 * UQ_production_periods_unit_start; `plant_operational_date` runs only for stops no period holds.
 */
const BACKLOG_SQL = `SELECT e."unit_id"::text AS "unit_id", u."name" AS "unit_name",
       to_char(d."local_date", 'YYYY-MM-DD') AS "local_date",
       count(*)::int AS "stops",
       sum(extract(epoch FROM e."end_time" - e."start_time"))::float8 AS "uncoded_seconds",
       min(e."end_time") AS "oldest_end"
  FROM "production_events" e
  LEFT JOIN "units" u ON u."id" = e."unit_id"
  LEFT JOIN LATERAL (SELECT p."local_date" FROM "current_production_periods" p
                      WHERE p."tenant_id" = e."tenant_id" AND p."unit_id" = e."unit_id"
                        AND p."utc_start" <= e."start_time" AND p."utc_end" > e."start_time"
                      ORDER BY p."utc_start" DESC LIMIT 1) pd ON true
  CROSS JOIN LATERAL (SELECT coalesce(pd."local_date",
                                      "plant_operational_date"(e."tenant_id", e."start_time")) AS "local_date") d
 WHERE e."tenant_id" = $1 AND e."coding_state" = 'uncoded' AND e."physical_state" = 'closed'
   AND e."end_time" >= $2 AND e."end_time" <= $3 AND ${BACKLOG_STOP}
   AND d."local_date" IS NOT NULL
 GROUP BY 1, 2, 3
 ORDER BY 3, 1`;

/** One row per holder of any of `roles` on the unit (holders cached per role and unit). */
async function rowsForHolders(
  holders: HolderCache,
  target: { roles: readonly string[]; unitId: string },
  row: Omit<NotificationRow, 'user_id'>,
): Promise<NotificationRow[]> {
  const users = new Set<string>();
  for (const role of target.roles) {
    for (const user of await holders.of(role, target.unitId)) users.add(user);
  }
  return [...users].sort().map((userId) => ({ user_id: userId, ...row }));
}

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

/** The plant's reminder timings and how far back stops are looked at (`NOTIFY_LOOKBACK_DAYS`). */
export type DowntimeAlertTimings = WorkReminderPolicy & {
  lookbackDays: number;
};

interface AlertInput {
  tenantId: string;
  asOf: Date;
  timings: DowntimeAlertTimings;
  holders: HolderCache;
}

const hoursMs = (first: number, second: number): [number, number] => [
  first * HOUR_MS,
  second * HOUR_MS,
];

/**
 * `long_open_stop`: an open unplanned stop running past the plant's long-stop hours, then its escalation hours
 * (`work_reminders`), tells production engineering and plant management of its unit once per event and level —
 * the highest level reached only.
 */
export async function longStopRows(
  manager: EntityManager,
  input: AlertInput,
): Promise<NotificationRow[]> {
  const now = input.asOf.getTime();
  const { timings } = input;
  const levels = hoursMs(timings.longStopHours, timings.longStopEscalateHours);
  const stops: OpenStopRow[] = await manager.query(OPEN_STOPS_SQL, [
    input.tenantId,
    new Date(now - timings.lookbackDays * DAY_MS),
    new Date(now - Math.min(...levels)),
  ]);
  const rows: NotificationRow[] = [];
  for (const stop of stops) {
    const runningMs = now - new Date(stop.start).getTime();
    const level = reachedLevel(runningMs, levels);
    if (level === 0) continue;
    const detail = {
      level,
      message: `Stop running for ${Math.floor(runningMs / 3_600_000)} h`,
      eventId: stop.id,
      unitId: stop.unit_id,
      unitName: stop.unit_name,
      startedAt: new Date(stop.start).toISOString(),
      runningSeconds: Math.floor(runningMs / 1000),
      alertedAt: input.asOf.toISOString(),
    };
    const target = { roles: LONG_STOP_ROLES, unitId: stop.unit_id };
    rows.push(
      ...(await rowsForHolders(input.holders, target, {
        kind: 'long_open_stop',
        dedupe_key: longStopKey(stop.id, level),
        entity_type: 'production_event',
        entity_id: stop.id,
        detail,
      })),
    );
  }
  return rows;
}

function backlogDetail(
  day: BacklogRow,
  level: number,
  asOf: Date,
): Record<string, unknown> {
  return {
    level,
    message: `${plural(day.stops, 'uncoded stop', 'uncoded stops')} waiting for a reason`,
    unitId: day.unit_id,
    unitName: day.unit_name,
    localDate: day.local_date,
    stops: day.stops,
    uncodedSeconds: Math.round(day.uncoded_seconds),
    oldestEndedAt: new Date(day.oldest_end).toISOString(),
    alertedAt: asOf.toISOString(),
  };
}

/**
 * `uncoded_backlog`: a unit and production day with an uncoded stop (any class, not a micro-stop) that ended the plant's uncoded
 * age ago, then its escalation hours (`work_reminders`), tells the operators and production engineers of the
 * unit once per unit, day and level — the highest level its oldest uncoded stop reached.
 */
export async function uncodedBacklogRows(
  manager: EntityManager,
  input: AlertInput,
): Promise<NotificationRow[]> {
  const now = input.asOf.getTime();
  const { timings } = input;
  const levels = hoursMs(timings.uncodedAgeHours, timings.uncodedEscalateHours);
  const days: BacklogRow[] = await manager.query(BACKLOG_SQL, [
    input.tenantId,
    new Date(now - timings.lookbackDays * DAY_MS),
    new Date(now - Math.min(...levels)),
  ]);
  const rows: NotificationRow[] = [];
  for (const day of days) {
    const level = reachedLevel(
      now - new Date(day.oldest_end).getTime(),
      levels,
    );
    if (level === 0) continue;
    const detail = backlogDetail(day, level, input.asOf);
    const target = { roles: BACKLOG_ROLES, unitId: day.unit_id };
    rows.push(
      ...(await rowsForHolders(input.holders, target, {
        kind: 'uncoded_backlog',
        dedupe_key: uncodedBacklogKey(day.unit_id, day.local_date, level),
        entity_type: 'unit',
        entity_id: day.unit_id,
        detail,
      })),
    );
  }
  return rows;
}
