/**
 * P4 4.11a: the PLA and downtime messages of the test weeks in the flat OT format (`docs/MQTT_PAYLOADS_FOR_OT.md`
 * §1 and §2, 12 Dec 2026). The messages carry no send time; the intake dates the delivery by its receive time. The
 * PLA messages carry no reason split (decision 15 allows both): leila codes the declared losses of 1–11 Nov by hand
 * and 12–14 Nov stay uncoded. `SCHEMA_VERSION` is the contract 1.0 version the measurement messages still carry.
 */
import {
  plaFigures,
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

/** What a PLA message states: its identity, window, figures in tonnes and whether the actual is an estimate. */
export interface DeclaredPayload {
  eventId: string;
  date: string;
  /** null = one daily total (cadence day) */
  shift: ShiftName | null;
  window: Window;
  planned: number;
  actual: number;
  shortfall: number;
  /** true on a weigher-fault day: the actual is an estimate */
  estimated: boolean;
}

/** One PLA message of Extruder1 for any declared window (no `shift_name` = the whole day). */
export function declaredMessage(
  input: DeclaredPayload,
  revision: number,
  status: 'DETECTED' | 'CONFIRMED',
): Record<string, unknown> {
  return {
    event_id: input.eventId,
    event_revision: revision,
    status,
    unit_code: 'Extruder1',
    production_date: input.date,
    ...(input.shift ? { shift_name: input.shift } : {}),
    period_start: input.window.from,
    period_end: input.window.to,
    product_code: PRODUCT_CODE,
    planned_t: input.planned,
    actual_good_t: input.actual,
    shortfall_t: input.shortfall,
    estimated: input.estimated,
  };
}

/** One PLA message of Extruder1: a shift, or the day when `shift` is null. */
export function plaMessage(
  date: string,
  shift: ShiftName | null,
  revision: number,
  status: 'DETECTED' | 'CONFIRMED',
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
      estimated: WEIGHER_FAULT_DAYS.includes(date),
    },
    revision,
    status,
  );
}

/** One stop as OT sends it in a revision: no end = OPEN, an end = CLOSED. */
export interface GatewayStop {
  eventId: string;
  unitCode: string;
  equipmentCode: string | null;
  start: string;
  end: string | null;
  /** null = sent without a reason */
  reasonCode: string | null;
  description?: string;
}

/** The downtime message of `stop` at `revision` (the plant dates the stop by its calendar). */
export function downtimeStopMessage(
  stop: GatewayStop,
  revision: number,
): Record<string, unknown> {
  const message: Record<string, unknown> = {
    event_id: stop.eventId,
    event_revision: revision,
    status: stop.end === null ? 'OPEN' : 'CLOSED',
    unit_code: stop.unitCode,
    start_time: stop.start,
  };
  if (stop.end !== null) message.end_time = stop.end;
  if (stop.equipmentCode) message.equipment_code = stop.equipmentCode;
  if (stop.reasonCode) message.reason_code = stop.reasonCode;
  if (stop.description) message.description = stop.description;
  return message;
}

/** A stop as OT sends it: OPEN (revision 1), then CLOSED with its end (revision 2). */
export function stopMessages(stop: ScheduledStop): Record<string, unknown>[] {
  const gateway: GatewayStop = {
    eventId: stopEventId(stop),
    unitCode: stop.unitCode,
    equipmentCode: stop.equipmentCode,
    start: stop.start,
    end: stop.end,
    reasonCode: stop.reasonCode,
  };
  return [
    downtimeStopMessage({ ...gateway, end: null }, 1),
    downtimeStopMessage(gateway, 2),
  ];
}
