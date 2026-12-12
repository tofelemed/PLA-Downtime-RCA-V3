/**
 * The people's part of the 28 Oct downtime journey, each step kept when already done: omid codes the worked stop
 * and the unknown-reason stop; admin closes the unknown-unit row of OT's first Pelletizer1 message (OT then sends it
 * corrected, on Extruder1); leila merges the two back-to-back trips and splits the Pelletizer stop; reza verifies the
 * worked stop's coding.
 */
import { PersonKey } from '../train-catalog';
import { reasonId } from '../test-weeks/week-context';
import { eventOf, Journey, JourneyEvent, purpose } from './journey-context';
import {
  journeyStop,
  OPERATOR_CODES,
  PELLETIZER_SPLIT_AT,
} from './journey-schedule';

interface ExceptionRow {
  id: string;
  errorCode: string;
  state: string;
  detail?: unknown;
}

const PELLETIZER = 'Pelletizer1';

/** The operator codes one stop with its reason (one reason; the split is the engineer's, decision 2026-10-30). */
export async function codeStop(
  journey: Journey,
  key: keyof typeof OPERATOR_CODES,
  person: PersonKey = 'omid',
): Promise<void> {
  const event = await eventOf(journey, journeyStop(key).eventId);
  if (event.reasonCodeId) {
    journey.ctx.tally.kept('stops coded by the operator');
    return;
  }
  await journey.ctx.as(person).call(
    'PATCH',
    `/v2/production-events/${event.id}`,
    {
      reasonCodeId: reasonId(journey, OPERATOR_CODES[key]),
      changeReason: 'Coded from the shift log',
    },
    { ifMatch: event.rowVersion },
  );
  journey.ctx.tally.created('stops coded by the operator');
}

async function openUnknownUnit(
  journey: Journey,
): Promise<ExceptionRow | undefined> {
  const rows = await journey.ctx
    .admin()
    .listAll<ExceptionRow>('/v2/ingestion-exceptions', {
      connectionId: journey.connectionId,
      state: 'open',
    });
  return rows.find(
    (row) =>
      row.errorCode === 'unknown_unit' &&
      JSON.stringify(row.detail ?? {}).includes(PELLETIZER),
  );
}

/**
 * Admin closes the unknown-unit row of OT's first Pelletizer1 message without data: OT corrects it (Pelletizer1 is
 * equipment of Extruder1) and sends revision 2, which creates the stop.
 */
export async function closeUnknownPelletizer(journey: Journey): Promise<void> {
  const item = await openUnknownUnit(journey);
  if (!item) {
    journey.ctx.tally.kept('unknown unit closed');
    return;
  }
  await journey.ctx.admin().post(
    `/v2/ingestion-exceptions/${item.id}/resolve`,
    {
      action: 'irrecoverable',
      reason:
        'Pelletizer1 is equipment of Extruder1, not a unit: OT sends the stop again corrected',
    },
    purpose(journey, `close ${item.id}`),
  );
  journey.ctx.tally.created('unknown unit closed');
}

/** leila merges the 18:00 and 18:05 trips (adjacent, one unit) into one stop. */
export async function mergeTrips(journey: Journey): Promise<void> {
  const [first, second] = await Promise.all(
    ['TRIP-A', 'TRIP-B'].map((key) =>
      eventOf(journey, journeyStop(key).eventId),
    ),
  );
  if (first.supersededByEventId) {
    journey.ctx.tally.kept('trips merged');
    return;
  }
  await journey.ctx.as('leila').post(
    '/v2/production-events/merge',
    {
      events: [first, second].map((e: JourneyEvent) => ({
        eventId: e.id,
        expectedVersion: e.rowVersion,
      })),
      reason: 'One trip: the drive tripped again on restart',
    },
    purpose(journey, 'merge 18:00 and 18:05 trips'),
  );
  journey.ctx.tally.created('trips merged');
}

/** leila splits the Pelletizer stop at 16:38 plant time. */
export async function splitPelletizer(journey: Journey): Promise<void> {
  const event = await eventOf(journey, journeyStop('PELLETIZER').eventId);
  if (event.supersededByEventId) {
    journey.ctx.tally.kept('Pelletizer stop split');
    return;
  }
  await journey.ctx.as('leila').post(
    `/v2/production-events/${event.id}/split`,
    {
      splitAt: PELLETIZER_SPLIT_AT,
      reason: 'Two trips: the motor restarted at 16:38 and tripped again',
    },
    purpose(journey, 'split the Pelletizer stop'),
    { ifMatch: event.rowVersion },
  );
  journey.ctx.tally.created('Pelletizer stop split');
}

/** reza verifies the worked stop's coding. */
export async function verifyWorked(journey: Journey): Promise<void> {
  const event = await eventOf(journey, journeyStop('WORKED').eventId);
  if (event.verification.verifiedAt) {
    journey.ctx.tally.kept('worked stop verified');
    return;
  }
  await journey.ctx
    .as('reza')
    .post(
      '/v2/production-events/verification',
      { eventIds: [event.id] },
      purpose(journey, 'verify the worked stop'),
    );
  journey.ctx.tally.created('worked stop verified');
}
