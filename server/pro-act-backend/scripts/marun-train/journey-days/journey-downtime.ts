/**
 * The people's part of the 28 Oct downtime journey, each step kept when already done: omid codes the worked stop
 * and the unknown-reason stop; admin binds the unknown unit Pelletizer1 to Extruder1 (a unit alias of the gateway
 * connection, 06 §4.5) and replays its quarantined message; leila merges the two back-to-back trips and splits the
 * replayed Pelletizer stop; reza verifies the worked stop's coding.
 */
import { PersonKey } from '../train-catalog';
import { reasonId } from '../test-weeks/week-context';
import {
  eventOf,
  Journey,
  JourneyEvent,
  purpose,
  waitUntil,
} from './journey-context';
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

interface AliasRow {
  field: string;
  sourceCode: string;
  targetCode: string;
}

const PELLETIZER = 'Pelletizer1';

/** The operator codes one stop with its reason (one reason; the split is the engineer's, decision 2026-10-30). */
export async function codeStop(
  journey: Journey,
  key: keyof typeof OPERATOR_CODES & string,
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

async function bindAlias(journey: Journey): Promise<void> {
  const path = `/v2/connections/${journey.connectionId}/code-aliases`;
  const aliases = await journey.ctx.admin().get<{ items: AliasRow[] }>(path);
  const bound = aliases.items.some(
    (a) =>
      a.field === 'unit' &&
      a.sourceCode.toLowerCase() === PELLETIZER.toLowerCase(),
  );
  if (bound) return;
  await journey.ctx
    .admin()
    .post(
      path,
      { field: 'unit', sourceCode: PELLETIZER, targetCode: 'Extruder1' },
      purpose(journey, 'alias Pelletizer1'),
    );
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

/** Admin binds Pelletizer1 to Extruder1 and replays the quarantined stop; it then exists on Extruder1. */
export async function bindAndReplayPelletizer(journey: Journey): Promise<void> {
  const eventId = journeyStop('PELLETIZER').eventId;
  await bindAlias(journey);
  const item = await openUnknownUnit(journey);
  if (!item) {
    journey.ctx.tally.kept('unknown unit bound and replayed');
    return;
  }
  await journey.ctx.admin().post(
    `/v2/ingestion-exceptions/${item.id}/resolve`,
    {
      action: 'replay',
      reason:
        'Pelletizer1 is the pelletizer of Extruder1: bound to the unit, then replayed',
    },
    purpose(journey, `replay ${item.id}`),
  );
  await waitUntil(journey, `${eventId} on Extruder1`, async () =>
    eventOf(journey, eventId).then(
      () => true,
      () => false,
    ),
  );
  journey.ctx.tally.created('unknown unit bound and replayed');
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

/** leila splits the replayed Pelletizer stop at 16:38 plant time. */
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
