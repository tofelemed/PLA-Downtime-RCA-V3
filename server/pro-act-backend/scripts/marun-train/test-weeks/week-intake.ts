/**
 * P4 4.11a: the test weeks through the MQTT intake. Periods are materialised first, so each PLA meets its periods
 * and a daily total on a shift-cadence day gets its `declared_grain_mismatch` item when stored (A25). Then the gateway
 * publishes Extruder1's totaliser, the stops and the shift / day PLA (revision 1 DETECTED, revision 2 CONFIRMED up to
 * 13 Nov), and the driver waits until every expected event has arrived and the stops are closed.
 */
import { setTimeout as sleep } from 'timers/promises';
import { UNIT } from '../train-catalog';
import { counterSamples, measurementMessages } from './measurements';
import { plaEventId, plaMessage, stopEventId, stopMessages } from './messages';
import {
  GatewayMessage,
  publishAll,
  PublisherSettings,
  TOPICS,
} from './publisher';
import { shiftsOf, STOPS, TEST_DAYS, WINDOW, WORKFLOW } from './schedule';
import {
  bySourceId,
  unitId,
  Week,
  WeekEvent,
  windowEvents,
} from './week-context';

const POLL_MS = 10_000;
const WAIT_LIMIT_MS = 20 * 60_000;

const GATEWAY_STOPS = STOPS.filter((s) => s.via === 'gateway');

export async function materializeWindow(week: Week): Promise<void> {
  await week.ctx
    .as('sara')
    .post(
      '/v2/production-periods/materialize',
      { unitIds: [unitId(week, UNIT.code)], from: WINDOW.from, to: WINDOW.to },
      'materialize test weeks',
    );
  week.ctx.tally.add(
    'test-week periods',
    1,
    0,
    `${WINDOW.from} → ${WINDOW.to}`,
  );
}

function plaMessages(at: Date): GatewayMessage[] {
  const first = TEST_DAYS.flatMap((date) =>
    shiftsOf(date).map((shift) => plaMessage(date, shift, 1, 'DETECTED', at)),
  );
  const confirmedAt = new Date(at.getTime() + 60_000);
  const second = TEST_DAYS.filter(
    (date) => date <= WORKFLOW.confirmedThrough,
  ).flatMap((date) =>
    shiftsOf(date).map((shift) =>
      plaMessage(date, shift, 2, 'CONFIRMED', confirmedAt),
    ),
  );
  return [...first, ...second].map((payload) => ({
    topic: TOPICS.pla,
    payload,
  }));
}

/** Totaliser, then stops, then PLA: each PLA finds its stops and its measured actuals stored before it. */
export function weekMessages(at: Date): GatewayMessage[] {
  const measurements = measurementMessages(counterSamples(WINDOW), at).map(
    (payload) => ({
      topic: TOPICS.measurement(UNIT.code),
      payload,
    }),
  );
  const stops = GATEWAY_STOPS.flatMap((s) => stopMessages(s, at)).map(
    (payload) => ({ topic: TOPICS.downtime, payload }),
  );
  return [...measurements, ...stops, ...plaMessages(at)];
}

export async function publishWeeks(
  week: Week,
  settings: PublisherSettings,
): Promise<void> {
  const messages = weekMessages(new Date());
  const sent = await publishAll(settings, messages);
  week.ctx.tally.add(
    'gateway messages',
    sent,
    0,
    'measurement, downtime_stop and pla_declared',
  );
}

/** Gateway event ids still missing (or a stop still open) among the events of the window. */
function missing(events: readonly WeekEvent[]): string[] {
  const stopIds = GATEWAY_STOPS.map(stopEventId);
  const plaIds = TEST_DAYS.flatMap((date) =>
    shiftsOf(date).map((shift) => plaEventId(date, shift)),
  );
  const openStops = stopIds.filter(
    (id) => bySourceId(events, id)?.endTime === null,
  );
  return [...stopIds, ...plaIds]
    .filter((id) => !bySourceId(events, id))
    .concat(openStops);
}

async function gatewayEvents(week: Week): Promise<WeekEvent[]> {
  const units = ['Extruder1', 'POLY1', 'DRY1'];
  return (
    await Promise.all(units.map((code) => windowEvents(week, code)))
  ).flat();
}

/**
 * No API reports the intake outbox, so the driver waits on its effect: every gateway stop and PLA stored and every stop
 * closed, twice in a row (the CONFIRMED revisions follow their DETECTED ones on the same connection, in order).
 */
export async function waitForIntake(week: Week): Promise<void> {
  const deadline = Date.now() + WAIT_LIMIT_MS;
  let settled = 0;
  while (settled < 2) {
    if (Date.now() > deadline)
      throw new Error(
        'the intake did not store the test weeks within 20 minutes',
      );
    await sleep(POLL_MS);
    const left = missing(await gatewayEvents(week));
    settled = left.length === 0 ? settled + 1 : 0;
    if (left.length > 0)
      week.ctx.logger.log(
        `waiting for ${left.length} gateway events (${left.slice(0, 3).join(', ')} …)`,
      );
  }
  week.ctx.tally.add(
    'gateway events stored',
    0,
    GATEWAY_STOPS.length,
    'every stop closed, every PLA stored',
  );
}
