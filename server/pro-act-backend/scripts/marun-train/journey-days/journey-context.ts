/**
 * What the journey-days driver reads before it writes: the test weeks' plant ids (units, equipment, reasons, HD5502),
 * the gateway connection, and the events of 28–29 Oct, plus a poll that waits on the intake's effect (no API reports
 * the intake outbox). Every request goes through the public API as the acting person.
 */
import { setTimeout as sleep } from 'timers/promises';
import { GATEWAY } from '../train-catalog-setup';
import { TrainContext } from '../train-context';
import {
  bySourceId,
  resolveIds,
  unitId,
  WeekEvent,
  WeekIds,
} from '../test-weeks/week-context';
import { JOURNEY_WINDOW } from './journey-schedule';

export interface JourneyEvent extends WeekEvent {
  status: string;
  description: string | null;
  supersededByEventId: string | null;
}

export interface Journey {
  ctx: TrainContext;
  ids: WeekIds;
  /** the active gateway connection of the plant (`<topicPrefix>/#`) */
  connectionId: string;
  /** tags command purposes, so a re-run never replays an earlier run's stored answer */
  runTag: string;
  /** gateway `event_id` → stored event id, once seen (a superseded event may leave the list) */
  known: Map<string, string>;
}

interface ConnectionRow {
  id: string;
  isActive: boolean;
  endpointConfig?: { payloadProfile?: { kind?: string; topicPrefix?: string } };
}

const POLL_MS = 3_000;
const WAIT_LIMIT_MS = 5 * 60_000;

async function gatewayConnection(ctx: TrainContext): Promise<string> {
  const rows = await ctx.admin().listAll<ConnectionRow>('/v2/connections');
  const found = rows.find(
    (row) =>
      row.isActive &&
      row.endpointConfig?.payloadProfile?.kind === 'gateway' &&
      row.endpointConfig.payloadProfile.topicPrefix === GATEWAY.topicPrefix,
  );
  if (!found)
    throw new Error(
      `no active gateway connection on ${GATEWAY.topicPrefix}: run db:seed-marun-train first`,
    );
  return found.id;
}

export async function openJourney(ctx: TrainContext): Promise<Journey> {
  return {
    ctx,
    ids: await resolveIds(ctx),
    connectionId: await gatewayConnection(ctx),
    runTag: new Date().toISOString(),
    known: new Map(),
  };
}

/** The events of the units in 28 Oct 06:00 → 30 Oct 06:00 Tehran (any source). */
export async function journeyEvents(
  journey: Journey,
  unitCodes: readonly string[] = ['Extruder1', 'DRY1'],
): Promise<JourneyEvent[]> {
  const lists = await Promise.all(
    unitCodes.map((code) =>
      journey.ctx.admin().listAll<JourneyEvent>('/v2/production-events', {
        unitIds: unitId(journey, code),
        from: JOURNEY_WINDOW.from,
        to: JOURNEY_WINDOW.to,
      }),
    ),
  );
  return lists.flat();
}

/** One event as stored now (superseded ones included). */
export function eventById(journey: Journey, id: string): Promise<JourneyEvent> {
  return journey.ctx.admin().get<JourneyEvent>(`/v2/production-events/${id}`);
}

/** The stored event of a gateway `event_id`; throws when it has not arrived. */
export async function eventOf(
  journey: Journey,
  eventId: string,
): Promise<JourneyEvent> {
  const seen = journey.known.get(eventId);
  if (seen) return eventById(journey, seen);
  const found = bySourceId(await journeyEvents(journey), eventId);
  if (!found) throw new Error(`${eventId} has not arrived`);
  journey.known.set(eventId, found.id);
  return eventById(journey, found.id);
}

/** Polls `check` until it answers true (twice in a row), within five minutes. */
export async function waitUntil(
  journey: Journey,
  what: string,
  check: () => Promise<boolean>,
): Promise<void> {
  const deadline = Date.now() + WAIT_LIMIT_MS;
  let settled = 0;
  while (settled < 2) {
    if (Date.now() > deadline)
      throw new Error(`gave up waiting for ${what} after five minutes`);
    await sleep(POLL_MS);
    settled = (await check()) ? settled + 1 : 0;
  }
  journey.ctx.logger.log(`ready: ${what}`);
}

/** Waits until every gateway `event_id` is stored and passes `ready`. */
export function waitForEvents(
  journey: Journey,
  eventIds: readonly string[],
  ready: (event: JourneyEvent) => boolean = () => true,
): Promise<void> {
  return waitUntil(journey, eventIds.join(', '), async () => {
    const events = await journeyEvents(journey);
    return eventIds.every((id) => {
      const event = bySourceId(events, id);
      if (event) journey.known.set(id, event.id);
      return !!event && ready(event);
    });
  });
}

export const purpose = (journey: Journey, what: string) =>
  `${what} (${journey.runTag})`;
