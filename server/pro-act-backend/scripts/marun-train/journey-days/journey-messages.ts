/**
 * The PLA and downtime messages of the October journey days in the flat OT format (`docs/MQTT_PAYLOADS_FOR_OT.md`),
 * built with the test-weeks builders. Each stop has
 * its own list of revisions, and the driver publishes them phase by phase so the people act in between (the operator
 * codes the open stop's closing, the engineer merges before OT's late correction, the day is certified before the
 * three late stops of 29 Oct arrive).
 */
import {
  declaredMessage,
  downtimeStopMessage,
  plaEventId,
} from '../test-weeks/messages';
import { GatewayMessage, TOPICS } from '../test-weeks/publisher';
import {
  JOURNEY_PLA,
  JourneyDate,
  JourneyStop,
  journeyStop,
  journeyWindowOf,
  PELLETIZER_EQUIPMENT,
  TRIP_A_LATE_END,
  WORKED_SOURCE_RECODE,
} from './journey-schedule';

export interface StopRevision {
  revision: number;
  /** null = still open */
  end: string | null;
  reasonCode: string | null;
  description: string;
  /** OT's corrected codes, when this revision changes them */
  unitCode?: string;
  equipmentCode?: string | null;
}

const opened = (s: JourneyStop): StopRevision => ({
  revision: 1,
  end: null,
  reasonCode: s.reasonCode,
  description: s.description,
});

const closed = (s: JourneyStop, revision = 2): StopRevision => ({
  revision,
  end: s.firstEnd ?? s.end,
  reasonCode: s.reasonCode,
  description: s.description,
});

/** Revisions that differ from "opens, then closes" (06 §3.2 lifecycle). */
const SPECIAL: Readonly<Record<string, (s: JourneyStop) => StopRevision[]>> = {
  WORKED: (s) => [
    opened(s),
    closed(s),
    {
      revision: 3,
      end: s.end,
      reasonCode: WORKED_SOURCE_RECODE,
      description: `${s.description}; OT analysis now reports an electrical trip`,
    },
  ],
  SCREEN: (s) => [
    closed(s, 1),
    {
      revision: 2,
      end: s.end,
      reasonCode: null,
      description: `${s.description}, end corrected by OT`,
    },
  ],
  'TRIP-A': (s) => [
    closed(s, 1),
    {
      revision: 2,
      end: TRIP_A_LATE_END,
      reasonCode: s.reasonCode,
      description: `${s.description}, end corrected by OT`,
    },
  ],
  'TRIP-B': (s) => [closed(s, 1)],
  // OT first sends the pelletizer as a unit (rejected: unknown unit), then corrects it: the pelletizer is equipment
  // of Extruder1 (`docs/MQTT_PAYLOADS_FOR_OT.md`, "Correct the message and send it again")
  PELLETIZER: (s) => [
    closed(s, 1),
    {
      ...closed(s, 2),
      unitCode: 'Extruder1',
      equipmentCode: PELLETIZER_EQUIPMENT,
    },
  ],
};

/** Every revision OT sends for `stop`, in order. */
export function stopRevisions(stop: JourneyStop): StopRevision[] {
  const special = SPECIAL[stop.key];
  return special ? special(stop) : [opened(stop), closed(stop)];
}

/** The downtime message of `stop` at `revision`. */
export function journeyStopMessage(
  stop: JourneyStop,
  revision: number,
): Record<string, unknown> {
  const found = stopRevisions(stop).find((r) => r.revision === revision);
  if (!found) throw new Error(`${stop.key} has no revision ${revision}`);
  return downtimeStopMessage(
    {
      eventId: stop.eventId,
      unitCode: found.unitCode ?? stop.unitCode,
      equipmentCode:
        found.equipmentCode === undefined
          ? stop.equipmentCode
          : found.equipmentCode,
      start: stop.start,
      end: found.end,
      reasonCode: found.reasonCode,
      description: found.description,
    },
    revision,
  );
}

/** OT's daily total of Extruder1 for `date` (no reason split: people code it). */
export function journeyPlaMessage(
  date: JourneyDate,
  revision: number,
  status: 'DETECTED' | 'CONFIRMED',
): Record<string, unknown> {
  const pla = JOURNEY_PLA[date];
  return declaredMessage(
    {
      eventId: plaEventId(date, null),
      date,
      shift: null,
      window: journeyWindowOf(date),
      planned: pla.planned,
      actual: pla.actual,
      shortfall: pla.shortfall,
      estimated: false,
    },
    revision,
    status,
  );
}

export const PHASES = [
  'oct28-open',
  'oct28-close',
  'oct28-screen-revision',
  'oct28-pelletizer-correction',
  'oct28-trip-revision',
  'oct28-source-recode',
  'oct28-confirm',
  'oct29-open',
  'oct29-confirm',
  'oct29-late-stops',
] as const;

export type Phase = (typeof PHASES)[number];

type Part = ['pla', JourneyDate, 1 | 2] | ['stop', string, number];

/** What each phase publishes, in order. */
const PHASE_PARTS: Readonly<Record<Phase, readonly Part[]>> = {
  'oct28-open': [
    ['pla', '2026-10-28', 1],
    ['stop', 'PELLETIZER', 1],
    ['stop', 'SCREEN', 1],
    ['stop', 'TRIP-A', 1],
    ['stop', 'TRIP-B', 1],
    ['stop', 'WORKED', 1],
  ],
  // the closing revision, then the same message again (a QoS 1 redelivery: counted as a duplicate)
  'oct28-close': [
    ['stop', 'WORKED', 2],
    ['stop', 'WORKED', 2],
  ],
  'oct28-screen-revision': [['stop', 'SCREEN', 2]],
  'oct28-pelletizer-correction': [['stop', 'PELLETIZER', 2]],
  'oct28-trip-revision': [['stop', 'TRIP-A', 2]],
  'oct28-source-recode': [['stop', 'WORKED', 3]],
  'oct28-confirm': [['pla', '2026-10-28', 2]],
  'oct29-open': [
    ['pla', '2026-10-29', 1],
    ['stop', 'GEARBOX', 1],
    ['stop', 'GEARBOX', 2],
  ],
  'oct29-confirm': [['pla', '2026-10-29', 2]],
  'oct29-late-stops': [
    ['stop', 'GRADE', 1],
    ['stop', 'GRADE', 2],
    ['stop', 'DRYER', 1],
    ['stop', 'DRYER', 2],
    ['stop', 'TRIP', 1],
    ['stop', 'TRIP', 2],
  ],
};

function partMessage(part: Part): GatewayMessage {
  if (part[0] === 'pla') {
    const [, date, revision] = part;
    const status = revision === 1 ? 'DETECTED' : 'CONFIRMED';
    return {
      topic: TOPICS.pla,
      payload: journeyPlaMessage(date, revision, status),
    };
  }
  const [, key, revision] = part;
  return {
    topic: TOPICS.downtime,
    payload: journeyStopMessage(journeyStop(key), revision),
  };
}

/** The messages of `phase` (a redelivery is the same message twice). */
export function phaseMessages(phase: Phase): GatewayMessage[] {
  return PHASE_PARTS[phase].map((part) => partMessage(part));
}
