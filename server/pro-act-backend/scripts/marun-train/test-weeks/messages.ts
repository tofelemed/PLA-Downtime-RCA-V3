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

/** One `pla_declared` message of Extruder1: a shift, or the day when `shift` is null. */
export function plaMessage(
  date: string,
  shift: ShiftName | null,
  revision: number,
  status: 'DETECTED' | 'CONFIRMED',
  publishedAt: Date,
): Record<string, unknown> {
  const figures = plaFigures(date, shift);
  const window = windowOf(date, shift);
  return {
    schema_version: SCHEMA_VERSION,
    message_type: 'pla_declared',
    event_id: plaEventId(date, shift),
    event_revision: revision,
    published_at: publishedAt.toISOString(),
    unit_code: 'Extruder1',
    production_date: date,
    cadence: shift ? 'shift' : 'day',
    ...(shift ? { shift_name: shift } : {}),
    period_start: window.from,
    period_end: window.to,
    product_code: PRODUCT_CODE,
    planned: tonnes(figures.planned),
    actual_good: tonnes(figures.actual),
    shortfall: tonnes(figures.shortfall),
    status,
    measurement_quality: measurementQuality(date),
  };
}

const SCHEDULE_CLASS: Record<string, string> = {
  'PLANNED-MAINT': 'planned',
  'UTIL-POWER': 'external',
  'FEED-STARVED': 'external',
};

function stopBody(stop: ScheduledStop): Record<string, unknown> {
  const body: Record<string, unknown> = {
    unit_code: stop.unitCode,
    production_date: productionDateOf(stop.start),
    start_time: stop.start,
    schedule_class: SCHEDULE_CLASS[stop.reasonCode ?? ''] ?? 'unplanned',
    impact: 'full_stop',
  };
  if (stop.equipmentCode) body.equipment_code = stop.equipmentCode;
  if (stop.reasonCode) body.reason_code = stop.reasonCode;
  if (stop.reasonCode === 'FEED-STARVED')
    body.description = 'No powder feed from the dryer';
  return body;
}

/** A gateway stop as OT sends it: OPEN (revision 1), then CLOSED with its end (revision 2) one second later. */
export function stopMessages(
  stop: ScheduledStop,
  publishedAt: Date,
): Record<string, unknown>[] {
  const envelope = {
    schema_version: SCHEMA_VERSION,
    message_type: 'downtime_stop',
    event_id: stopEventId(stop),
  };
  const body = stopBody(stop);
  const closedAt = new Date(publishedAt.getTime() + 1000);
  return [
    {
      ...envelope,
      event_revision: 1,
      published_at: publishedAt.toISOString(),
      ...body,
      status: 'OPEN',
      end_time: null,
    },
    {
      ...envelope,
      event_revision: 2,
      published_at: closedAt.toISOString(),
      ...body,
      status: 'CLOSED',
      end_time: stop.end,
    },
  ];
}
