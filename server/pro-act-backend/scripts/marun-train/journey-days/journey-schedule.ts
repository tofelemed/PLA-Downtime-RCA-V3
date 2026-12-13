/**
 * The October journey days of HDPE-TRAIN as pure data (owner, 8 Dec 2026: re-seed the 28 and 29 Oct days that the
 * P4 4.11b re-seed wiped; `docs/DEMO_GUIDE_PLA_AND_DOWNTIME_JOURNEYS.md`). Teaching values, not Marun operating data.
 * 28 Oct is the worked downtime journey (an open stop closed by OT, coded by the operator, verified by the manager,
 * plus an unknown reason, an unknown unit, a merge and a split); 29 Oct is the declared day 240 / 208 / 32 with one
 * stop per class. Both days are accounted per production day (06:00 → 06:00 Tehran = 02:30Z, 4.11b clock): OT
 * declares one daily total for each. The external stop of 29 Oct is a DRY1 stop: Extruder1's starvation is derived
 * from the flow map (P7 7.7a–e), never published as an Extruder1 "No powder feed" stop.
 */
import { addDays, Window } from '../test-weeks/schedule';

export type JourneyDate = '2026-10-28' | '2026-10-29';
export type ScheduleClass = 'planned' | 'unplanned' | 'external';

export const JOURNEY_DAYS: readonly JourneyDate[] = [
  '2026-10-28',
  '2026-10-29',
];

const DAY_START_Z = 'T02:30:00Z';
const MINUTE_MS = 60_000;

/** The production day `date` (06:00 → 06:00 Tehran) as UTC instants. */
export function journeyWindowOf(date: string): Window {
  return {
    from: `${date}${DAY_START_Z}`,
    to: `${addDays(date, 1)}${DAY_START_Z}`,
  };
}

export const JOURNEY_WINDOW: Window = {
  from: journeyWindowOf(JOURNEY_DAYS[0]).from,
  to: journeyWindowOf(JOURNEY_DAYS[JOURNEY_DAYS.length - 1]).to,
};

export interface JourneyStop {
  key: string;
  date: JourneyDate;
  eventId: string;
  unitCode: string;
  equipmentCode: string | null;
  start: string;
  /** the end OT finally reports */
  end: string;
  /** the end of the first closing revision when OT corrects it later (else `end`) */
  firstEnd?: string;
  /** the reason OT sends (null = sent without a reason; the operator codes it) */
  reasonCode: string | null;
  scheduleClass: ScheduleClass;
  description: string;
}

const UNIT_TAG: Record<string, string> = {
  Extruder1: 'EXT1',
  DRY1: 'DRY1',
  Pelletizer1: 'PEL1',
};

/** `MRN-HDPE-EXT1-DT-20261028T1535Z`: the unit tag and the start minute (06 §2.2). */
function stopId(unitCode: string, start: string): string {
  const minute = start.slice(0, 16).replace(/[-:]/g, '');
  return `MRN-HDPE-${UNIT_TAG[unitCode]}-DT-${minute}Z`;
}

type StopSpec = Omit<JourneyStop, 'eventId'>;

const stop = (spec: StopSpec): JourneyStop => ({
  ...spec,
  eventId: stopId(spec.unitCode, spec.start),
});

/** 28 Oct, plant time: 16:30 unknown unit, 17:00 unknown reason, 18:00 + 18:05 trips (merged), 19:05 the worked stop. */
const OCT_28: readonly JourneyStop[] = [
  stop({
    key: 'PELLETIZER',
    date: '2026-10-28',
    unitCode: 'Pelletizer1',
    equipmentCode: null,
    start: '2026-10-28T13:00:00Z',
    end: '2026-10-28T13:15:00Z',
    reasonCode: 'ELEC-TRIP',
    scheduleClass: 'unplanned',
    description: 'Pelletizer motor trip',
  }),
  stop({
    key: 'SCREEN',
    date: '2026-10-28',
    unitCode: 'Extruder1',
    equipmentCode: 'EXT1-SC',
    start: '2026-10-28T13:30:00Z',
    firstEnd: '2026-10-28T13:42:00Z',
    end: '2026-10-28T13:45:00Z',
    reasonCode: 'SCREEN-CHANGE',
    scheduleClass: 'planned',
    description: 'Screen pack change',
  }),
  stop({
    key: 'TRIP-A',
    date: '2026-10-28',
    unitCode: 'Extruder1',
    equipmentCode: 'EXT1-Main',
    start: '2026-10-28T14:30:00Z',
    end: '2026-10-28T14:35:00Z',
    reasonCode: 'ELEC-TRIP',
    scheduleClass: 'unplanned',
    description: 'Main drive electrical trip',
  }),
  stop({
    key: 'TRIP-B',
    date: '2026-10-28',
    unitCode: 'Extruder1',
    equipmentCode: 'EXT1-Main',
    start: '2026-10-28T14:35:00Z',
    end: '2026-10-28T14:40:00Z',
    reasonCode: 'ELEC-TRIP',
    scheduleClass: 'unplanned',
    description: 'Main drive electrical trip on restart',
  }),
  stop({
    key: 'WORKED',
    date: '2026-10-28',
    unitCode: 'Extruder1',
    equipmentCode: 'EXT1-Main',
    start: '2026-10-28T15:35:00Z',
    end: '2026-10-28T16:10:00Z',
    reasonCode: null,
    scheduleClass: 'unplanned',
    description: 'Gearbox high vibration trip',
  }),
];

/** 29 Oct, plant time: 06:00 grade change, 06:12 gearbox, 08:00 DRY1 dryer fan trip, 09:30 electrical trip. */
const OCT_29: readonly JourneyStop[] = [
  stop({
    key: 'GRADE',
    date: '2026-10-29',
    unitCode: 'Extruder1',
    equipmentCode: 'EXT1-Main',
    start: '2026-10-29T02:30:00Z',
    end: '2026-10-29T02:50:00Z',
    reasonCode: 'GRADE-CHANGE',
    scheduleClass: 'planned',
    description: 'Grade change at the start of the day',
  }),
  stop({
    key: 'GEARBOX',
    date: '2026-10-29',
    unitCode: 'Extruder1',
    equipmentCode: 'EXT1-Main',
    start: '2026-10-29T02:42:00Z',
    end: '2026-10-29T03:17:00Z',
    reasonCode: 'MECH-GEARBOX',
    scheduleClass: 'unplanned',
    description: 'Gearbox failure during the restart',
  }),
  stop({
    key: 'DRYER',
    date: '2026-10-29',
    unitCode: 'DRY1',
    equipmentCode: 'DRY1-DRYER',
    start: '2026-10-29T04:30:00Z',
    end: '2026-10-29T05:00:00Z',
    reasonCode: 'ELEC-TRIP',
    scheduleClass: 'unplanned',
    description: 'Dryer fan motor electrical trip',
  }),
  stop({
    key: 'TRIP',
    date: '2026-10-29',
    unitCode: 'Extruder1',
    equipmentCode: 'EXT1-Main',
    start: '2026-10-29T06:00:00Z',
    end: '2026-10-29T06:12:00Z',
    reasonCode: 'ELEC-TRIP',
    scheduleClass: 'unplanned',
    description: 'Main drive electrical trip',
  }),
];

export const JOURNEY_STOPS: readonly JourneyStop[] = [...OCT_28, ...OCT_29];

export function journeyStop(key: string): JourneyStop {
  const found = JOURNEY_STOPS.find((s) => s.key === key);
  if (!found) throw new Error(`no journey stop ${key}`);
  return found;
}

/** OT re-codes the worked stop after the operator coded it (the review item "Source now reports a different reason"). */
export const WORKED_SOURCE_RECODE = 'ELEC-TRIP';
/** The operator's codes: the worked stop and the unknown-reason stop. */
export const OPERATOR_CODES: Readonly<Record<string, string>> = {
  WORKED: 'MECH-GEARBOX',
  SCREEN: 'GRADE-CHANGE',
};
/** OT's revision of the first merged trip after leila merged the pair (lands on the superseded original). */
export const TRIP_A_LATE_END = '2026-10-28T14:36:00Z';
/** leila splits the replayed Pelletizer stop here (16:38 plant time). */
/** The pelletizer is equipment of Extruder1: OT's corrected revision 2 of the PELLETIZER stop names it so. */
export const PELLETIZER_EQUIPMENT = 'Pelletizer1';

export const PELLETIZER_SPLIT_AT = '2026-10-28T13:08:00Z';

export interface JourneyPla {
  planned: number;
  actual: number;
  shortfall: number;
  /** the one reason the operator codes first (null: the engineer codes the split directly) */
  operatorReason: string | null;
  /** the engineer's split by tonnes (Σ = shortfall) */
  split: ReadonlyArray<{ reasonCode: string; quantity: number }>;
}

/** OT's daily totals. 29 Oct is the presented day (240 / 208 / 32); 28 Oct's split follows its stops at 28 t/h. */
export const JOURNEY_PLA: Readonly<Record<JourneyDate, JourneyPla>> = {
  '2026-10-28': {
    planned: 240,
    actual: 212,
    shortfall: 28,
    operatorReason: null,
    split: [
      { reasonCode: 'MECH-GEARBOX', quantity: 16.333 },
      { reasonCode: 'ELEC-TRIP', quantity: 11.667 },
    ],
  },
  '2026-10-29': {
    planned: 240,
    actual: 208,
    shortfall: 32,
    operatorReason: 'MECH-GEARBOX',
    split: [
      { reasonCode: 'MECH-GEARBOX', quantity: 20 },
      { reasonCode: 'FEED-STARVED', quantity: 12 },
    ],
  },
};

/** The stops during which Extruder1 makes nothing: its own (the Pelletizer stop is bound to it) and the DRY1 stop. */
export function extruderIdleStops(): JourneyStop[] {
  return JOURNEY_STOPS.filter((s) => s.unitCode !== 'BAG1');
}

const covered = (stops: readonly JourneyStop[], ms: number) =>
  stops.some((s) => Date.parse(s.start) <= ms && ms < Date.parse(s.end));

/** Extruder1's stopped minutes of the day (each minute once), over all its idle stops or the `keys` given. */
export function crossCheckMinutes(
  date: JourneyDate,
  keys?: readonly string[],
): number {
  const stops = extruderIdleStops().filter(
    (s) => !keys || keys.includes(s.key),
  );
  const { from, to } = journeyWindowOf(date);
  let count = 0;
  for (let ms = Date.parse(from); ms < Date.parse(to); ms += MINUTE_MS)
    if (covered(stops, ms)) count += 1;
  return count;
}
