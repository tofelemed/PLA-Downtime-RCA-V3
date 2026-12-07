import { DateTime } from 'luxon';
import { GatewayMessageTypeName } from './message-types/message-type';

/** A meaning check that failed: the JSON path it names and why (quarantined `SCHEMA_INVALID`). */
export interface GatewaySemanticProblem {
  path: string;
  detail: string;
}

type Message = Record<string, unknown>;
type Check = (
  message: Message,
  plantTimeZone: string | null,
) => GatewaySemanticProblem | null;

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * A calendar date that exists (`2026-11-31` and `2026-02-30` do not; the 1.0 `$defs/date` pattern accepts both).
 * Local to this lane: P3 must not import Phase 1 code. MERGE SWAP (P1): replace with Phase 1's `isOperationalDate`.
 */
export function isRealDate(value: string): boolean {
  const match = DATE.exec(value);
  if (!match) return false;
  const [year, month, day] = match.slice(1, 4).map(Number);
  if (month < 1 || month > 12 || day < 1) return false;
  return day <= new Date(Date.UTC(year, month, 0)).getUTCDate();
}

const str = (value: unknown): string | null =>
  typeof value === 'string' ? value : null;

function realProductionDate(message: Message): GatewaySemanticProblem | null {
  const date = str(message.production_date);
  if (date === null || isRealDate(date)) return null;
  return {
    path: '/production_date',
    detail: `/production_date ${date} is not a date that exists`,
  };
}

/** The end must lie after the start (half-open interval, 06 §2.3). */
function endAfterStart(startField: string, endField: string): Check {
  return (message) => {
    const start = str(message[startField]);
    const end = str(message[endField]);
    if (start === null || end === null) return null;
    if (Date.parse(end) > Date.parse(start)) return null;
    return {
      path: `/${endField}`,
      detail: `/${endField} ${end} is not after /${startField} ${start}`,
    };
  };
}

/**
 * `production_date` is the plant's operational date of the start: it may differ from the plant-local calendar date
 * of the start by one day (a Night shift that crosses midnight, a plant day that starts at 06:00), never more.
 * Without a plant zone (only a preview can decode a gateway packet without one) the check is skipped.
 */
function productionDateNearStart(startField: string): Check {
  return (message, plantTimeZone) => {
    const date = str(message.production_date);
    const start = str(message[startField]);
    if (date === null || start === null || plantTimeZone === null) return null;
    const local = DateTime.fromISO(start, { zone: plantTimeZone }).startOf(
      'day',
    );
    const declared = DateTime.fromISO(date, { zone: plantTimeZone });
    const days = Math.round(Math.abs(declared.diff(local, 'days').days));
    if (days <= 1) return null;
    return {
      path: '/production_date',
      detail: `/production_date ${date} is ${days} days from the plant-local date ${local.toISODate() ?? '?'} of /${startField} ${start} (${plantTimeZone}); at most 1 day is allowed`,
    };
  };
}

function quantityOf(
  message: Message,
  field: string,
): { value: unknown; uom: unknown } | null {
  const quantity = message[field];
  if (typeof quantity !== 'object' || quantity === null) return null;
  const { value, uom } = quantity as Record<string, unknown>;
  return { value, uom };
}

/** `planned` and `actual_good` are amounts of product: never negative (a negative shortfall is output above plan). */
function nonNegativeFigures(message: Message): GatewaySemanticProblem | null {
  for (const field of ['planned', 'actual_good']) {
    const value = quantityOf(message, field)?.value;
    if (typeof value === 'number' && value < 0) {
      return {
        path: `/${field}/value`,
        detail: `/${field}/value ${value} is negative`,
      };
    }
  }
  return null;
}

/** `planned`, `actual_good` and `shortfall` are one balance, so one unit. */
function oneUnit(message: Message): GatewaySemanticProblem | null {
  const planned = quantityOf(message, 'planned')?.uom;
  for (const field of ['actual_good', 'shortfall']) {
    const uom = quantityOf(message, field)?.uom;
    if (uom === undefined || uom === planned) continue;
    return {
      path: `/${field}/uom`,
      detail: `/${field}/uom ${JSON.stringify(uom)} differs from /planned/uom ${JSON.stringify(planned)}`,
    };
  }
  return null;
}

/** A declaration is published after its window closed: a window ending after `published_at` is a forecast. */
function windowClosedBeforePublish(
  message: Message,
): GatewaySemanticProblem | null {
  const end = str(message.period_end);
  const published = str(message.published_at);
  if (end === null || published === null) return null;
  if (Date.parse(end) <= Date.parse(published)) return null;
  return {
    path: '/period_end',
    detail: `/period_end ${end} is after /published_at ${published}: a window is declared once it has closed`,
  };
}

const CHECKS: Readonly<Record<GatewayMessageTypeName, readonly Check[]>> = {
  pla_declared: [
    realProductionDate,
    endAfterStart('period_start', 'period_end'),
    productionDateNearStart('period_start'),
    nonNegativeFigures,
    oneUnit,
    windowClosedBeforePublish,
  ],
  downtime_stop: [
    realProductionDate,
    endAfterStart('start_time', 'end_time'),
    productionDateNearStart('start_time'),
  ],
  measurement: [],
  gateway_status: [],
};

/**
 * The meaning checks of 06 §4.1 a JSON Schema cannot express, run on a schema-valid message whose instants are real:
 * a date that does not exist, an end not after its start, a `production_date` more than one day from the
 * plant-local date of the start, a negative `planned` / `actual_good`, PLA figures in different units, and a PLA
 * window that ends after it was published. The first problem wins; null = the message makes sense.
 */
export function checkGatewaySemantics(
  type: GatewayMessageTypeName,
  message: Message,
  plantTimeZone: string | null,
): GatewaySemanticProblem | null {
  for (const check of CHECKS[type]) {
    const problem = check(message, plantTimeZone);
    if (problem) return problem;
  }
  return null;
}
