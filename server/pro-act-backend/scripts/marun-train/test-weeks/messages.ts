/**
 * P4 4.11a: the gateway messages of the test weeks (contract 1.0, `docs/foundation/06_MQTT_PAYLOAD_CONTRACT.md` §3.1
 * `pla_declared`, §3.2 `downtime_stop`). `published_at` is the run's clock (D-P4-10), never the historic instant, so
 * the intake's lateness rules see a late batch, not a forged history. The PLA messages carry no reason split
 * (decision 15 allows both): leila codes the declared losses of 1–11 Nov by hand and 12–14 Nov stay uncoded.
 */
import {
  plaFigures,
  productionDateOf,
  ScheduledStop,
  ShiftName,
  WEIGHER_FAULT_DAYS,
  Window,
  windowOf,
} from './schedule';

export const SCHEMA_VERSION = '1.0';
export const PRODUCT_CODE = 'HD5502';

const UNIT_TAG: Record<ScheduledStop['unitCode'], string> = {
  Extruder1: 'EXT1',
  POLY1: 'POLY1',
  DRY1: 'DRY1',
  BAG1: 'BAG1',
};

const tonnes = (value: number) => ({ value, uom: 't' });
const compactDate = (date: string) => date.replace(/-/g, '');

/** `MRN-HDPE-EXT1-PLA-20261103-SHIFT-DAY`, or `…-20261104-DAILY` for a daily total. */
export function plaEventId(date: string, shift: ShiftName | null): string {
  const tail = shift ? `SHIFT-${shift.toUpperCase()}` : 'DAILY';
  return `MRN-HDPE-EXT1-PLA-${compactDate(date)}-${tail}`;
}

/** `MRN-HDPE-EXT1-DT-20261103T1205Z`: the unit and the stop's start minute (unique per unit). */
export function stopEventId(stop: ScheduledStop): string {
  const minute = stop.start.slice(0, 16).replace(/[-:]/g, '');
  return `MRN-HDPE-${UNIT_TAG[stop.unitCode]}-DT-${minute}Z`;
}

/** The weigher-fault days declare substituted figures (06 §3.1 sample 2). */
function measurementQuality(date: string): Record<string, unknown> {
  if (!WEIGHER_FAULT_DAYS.includes(date))
    return { flag: 'GOOD', weigher_fault: false };
  return {
    flag: 'SUBSTITUTED',
    weigher_fault: true,
    note: 'Belt weigher WI-1001 faulty; daily total from silo level change',
  };
}

/** What a `pla_declared` message states (06 §3.1): its identity, window, figures in tonnes and measurement quality. */
export interface DeclaredPayload {
  eventId: string;
  date: string;
  /** null = one daily total (cadence day) */
  shift: ShiftName | null;
  window: Window;
  planned: number;
  actual: number;
  shortfall: number;
  quality: Record<string, unknown>;
}

/** One `pla_declared` message of Extruder1 for any declared window. */
export function declaredMessage(
  input: DeclaredPayload,
  revision: number,
  status: 'DETECTED' | 'CONFIRMED',
  publishedAt: Date,
): Record<string, unknown> {
  return {
    schema_version: SCHEMA_VERSION,
    message_type: 'pla_declared',
    event_id: input.eventId,
    event_revision: revision,
    published_at: publishedAt.toISOString(),
    unit_code: 'Extruder1',
    production_date: input.date,
    cadence: input.shift ? 'shift' : 'day',
    ...(input.shift ? { shift_name: input.shift } : {}),
    period_start: input.window.from,
    period_end: input.window.to,
    product_code: PRODUCT_CODE,
    planned: tonnes(input.planned),
    actual_good: tonnes(input.actual),
    shortfall: tonnes(input.shortfall),
    status,
    measurement_quality: input.quality,
  };
}

/** One `pla_declared` message of Extruder1: a shift, or the day when `shift` is null. */
export function plaMessage(
  date: string,
  shift: ShiftName | null,
  revision: number,
  status: 'DETECTED' | 'CONFIRMED',
  publishedAt: Date,
): Record<string, unknown> {
  const figures = plaFigures(date, shift);
  return declaredMessage(
    {
      eventId: plaEventId(date, shift),
      date,
      shift,
      window: windowOf(date, shift),
      planned: figures.planned,
      actual: figures.actual,
      shortfall: figures.shortfall,
      quality: measurementQuality(date),
    },
    revision,
    status,
    publishedAt,
  );
}

const SCHEDULE_CLASS: Record<string, string> = {
  'PLANNED-MAINT': 'planned',
  'UTIL-POWER': 'external',
};

/** One stop as a gateway sends it in a revision (06 §3.2): no end = OPEN, an end = CLOSED. */
export interface GatewayStop {
  eventId: string;
  unitCode: string;
  equipmentCode: string | null;
  start: string;
  end: string | null;
  /** null = sent without a reason */
  reasonCode: string | null;
  scheduleClass: string;
  description?: string;
}

/** The `downtime_stop` message of `stop` at `revision`; the production date is the plant day of its start. */
export function downtimeStopMessage(
  stop: GatewayStop,
  revision: number,
  publishedAt: Date,
): Record<string, unknown> {
  const message: Record<string, unknown> = {
    schema_version: SCHEMA_VERSION,
    message_type: 'downtime_stop',
    event_id: stop.eventId,
    event_revision: revision,
    published_at: publishedAt.toISOString(),
    unit_code: stop.unitCode,
    production_date: productionDateOf(stop.start),
    start_time: stop.start,
    schedule_class: stop.scheduleClass,
    impact: 'full_stop',
  };
  if (stop.equipmentCode) message.equipment_code = stop.equipmentCode;
  if (stop.reasonCode) message.reason_code = stop.reasonCode;
  if (stop.description) message.description = stop.description;
  message.status = stop.end === null ? 'OPEN' : 'CLOSED';
  message.end_time = stop.end;
  return message;
}

/** A gateway stop as OT sends it: OPEN (revision 1), then CLOSED with its end (revision 2) one second later. */
export function stopMessages(
  stop: ScheduledStop,
  publishedAt: Date,
): Record<string, unknown>[] {
  const gateway: GatewayStop = {
    eventId: stopEventId(stop),
    unitCode: stop.unitCode,
    equipmentCode: stop.equipmentCode,
    start: stop.start,
    end: stop.end,
    reasonCode: stop.reasonCode,
    scheduleClass: SCHEDULE_CLASS[stop.reasonCode ?? ''] ?? 'unplanned',
  };
  const closedAt = new Date(publishedAt.getTime() + 1000);
  return [
    downtimeStopMessage({ ...gateway, end: null }, 1, publishedAt),
    downtimeStopMessage(gateway, 2, closedAt),
  ];
}
