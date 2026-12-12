/**
 * The October journey days in order: set-up, Extruder1's totaliser and run state, then 28 Oct and 29 Oct with the
 * gateway phases between the people's steps. Every wait is an "at least" condition, so a re-run after a failure
 * passes the steps already done (each people step keeps what it finds).
 */
import { plaEventId } from '../test-weeks/messages';
import { publishAll, PublisherSettings } from '../test-weeks/publisher';
import { certifyDay, codeDeclaredLoss, reopenDay } from './journey-accounting';
import {
  eventOf,
  Journey,
  JourneyEvent,
  waitForEvents,
  waitUntil,
} from './journey-context';
import {
  closeUnknownPelletizer,
  codeStop,
  mergeTrips,
  splitPelletizer,
  verifyWorked,
} from './journey-downtime';
import { journeyMeasurementMessages } from './journey-measurements';
import { Phase, phaseMessages } from './journey-messages';
import {
  JOURNEY_STOPS,
  journeyStop,
  TRIP_A_LATE_END,
} from './journey-schedule';
import {
  accountPerDay,
  backfillRoutes,
  materializeDays,
} from './journey-setup';

export type JourneyStep = (
  journey: Journey,
  settings: PublisherSettings,
) => Promise<void>;

const sameInstant = (a: string | null, b: string) =>
  a !== null && Date.parse(a) === Date.parse(b);
const ids = (keys: readonly string[]) =>
  keys.map((k) => journeyStop(k).eventId);
const closed = (e: JourneyEvent) => e.endTime !== null;
const confirmed = (e: JourneyEvent) =>
  e.declaredFigures?.sourceStatus === 'CONFIRMED';

const publish =
  (phase: Phase): JourneyStep =>
  async (journey, settings) => {
    const sent = await publishAll(settings, phaseMessages(phase));
    journey.ctx.tally.add('gateway messages', sent, 0, phase);
  };

const publishMeasurements: JourneyStep = async (journey, settings) => {
  const sent = await publishAll(
    settings,
    journeyMeasurementMessages(new Date()),
  );
  journey.ctx.tally.add(
    'gateway messages',
    sent,
    0,
    'totaliser and run state 28–29 Oct',
  );
};

const OCT_28_STOPS = JOURNEY_STOPS.filter(
  (s) => s.date === '2026-10-28' && s.unitCode !== 'Pelletizer1',
).map((s) => s.key);

async function stopEnded(
  journey: Journey,
  key: string,
  end: string,
): Promise<boolean> {
  return sameInstant(
    (await eventOf(journey, journeyStop(key).eventId)).endTime,
    end,
  );
}

async function reviewOpen(
  journey: Journey,
  key: string,
  kind: string,
): Promise<boolean> {
  const event = await eventOf(journey, journeyStop(key).eventId);
  const history = await journey.ctx.admin().get<{
    reviewItems: Array<{ kind: string; state: string }>;
  }>(`/v2/production-events/${event.id}/revisions`);
  return history.reviewItems.some(
    (item) => item.kind === kind && item.state === 'open',
  );
}

export const SETUP_STEPS: ReadonlyArray<[string, JourneyStep]> = [
  ['feed routes from commissioning', (j) => backfillRoutes(j)],
  ['periods of 28–29 Oct', (j) => materializeDays(j)],
  ['per day accounting on 28–29 Oct', (j) => accountPerDay(j)],
  ['totaliser and run state', publishMeasurements],
];

export const OCT_28_STEPS: ReadonlyArray<[string, JourneyStep]> = [
  ['publish oct28-open', publish('oct28-open')],
  [
    'wait for the 28 Oct stops and loss',
    (j) =>
      waitForEvents(j, [plaEventId('2026-10-28', null), ...ids(OCT_28_STOPS)]),
  ],
  ['publish oct28-close', publish('oct28-close')],
  [
    'wait for the worked stop to close',
    (j) => waitForEvents(j, ids(['WORKED']), closed),
  ],
  ['omid codes the worked stop', (j) => codeStop(j, 'WORKED')],
  ['omid codes the unknown-reason stop', (j) => codeStop(j, 'SCREEN')],
  ['publish oct28-screen-revision', publish('oct28-screen-revision')],
  [
    'wait for the corrected screen end',
    (j) =>
      waitUntil(j, 'SCREEN end', () =>
        stopEnded(j, 'SCREEN', journeyStop('SCREEN').end),
      ),
  ],
  [
    'admin closes the unknown unit Pelletizer1',
    (j) => closeUnknownPelletizer(j),
  ],
  [
    'publish oct28-pelletizer-correction',
    publish('oct28-pelletizer-correction'),
  ],
  [
    'wait for the corrected Pelletizer stop',
    (j) => waitForEvents(j, ids(['PELLETIZER'])),
  ],
  ['leila merges the trips', (j) => mergeTrips(j)],
  ['publish oct28-trip-revision', publish('oct28-trip-revision')],
  [
    'wait for the late correction',
    (j) =>
      waitUntil(j, 'TRIP-A late end', () =>
        stopEnded(j, 'TRIP-A', TRIP_A_LATE_END),
      ),
  ],
  ['leila splits the Pelletizer stop', (j) => splitPelletizer(j)],
  ['reza verifies the worked stop', (j) => verifyWorked(j)],
  ['publish oct28-source-recode', publish('oct28-source-recode')],
  [
    'wait for the source reason review item',
    (j) =>
      waitUntil(j, 'source_reason_changed', () =>
        reviewOpen(j, 'WORKED', 'source_reason_changed'),
      ),
  ],
  ['leila codes the 28 Oct loss', (j) => codeDeclaredLoss(j, '2026-10-28')],
  ['publish oct28-confirm', publish('oct28-confirm')],
  [
    'wait for the 28 Oct confirmation',
    (j) => waitForEvents(j, [plaEventId('2026-10-28', null)], confirmed),
  ],
  [
    'sara submits, maryam approves, reza certifies 28 Oct',
    (j) =>
      certifyDay(j, '2026-10-28', {
        revision: 1,
        submitter: 'sara',
        approver: 'maryam',
        certifier: 'reza',
        comment: 'Day checked and certified',
      }),
  ],
];

export const OCT_29_STEPS: ReadonlyArray<[string, JourneyStep]> = [
  ['publish oct29-open', publish('oct29-open')],
  [
    'wait for the 29 Oct loss',
    (j) => waitForEvents(j, [plaEventId('2026-10-29', null)]),
  ],
  [
    'wait for the gearbox stop to close',
    (j) => waitForEvents(j, ids(['GEARBOX']), closed),
  ],
  [
    'omid and leila code the 29 Oct loss',
    (j) => codeDeclaredLoss(j, '2026-10-29'),
  ],
  ['publish oct29-confirm', publish('oct29-confirm')],
  [
    'wait for the 29 Oct confirmation',
    (j) => waitForEvents(j, [plaEventId('2026-10-29', null)], confirmed),
  ],
  [
    'sara submits, reza approves, maryam certifies 29 Oct revision 1',
    (j) =>
      certifyDay(j, '2026-10-29', {
        revision: 1,
        submitter: 'sara',
        approver: 'reza',
        certifier: 'maryam',
        comment: 'Day checked and certified',
      }),
  ],
  ['publish oct29-late-stops', publish('oct29-late-stops')],
  [
    'wait for the three late stops to close',
    (j) => waitForEvents(j, ids(['GRADE', 'DRYER', 'TRIP']), closed),
  ],
  [
    'reza reopens 29 Oct',
    (j) =>
      reopenDay(
        j,
        '2026-10-29',
        1,
        'Three OT stops of 29 Oct arrived after certification',
      ),
  ],
  [
    'sara submits, maryam approves, reza certifies 29 Oct revision 2',
    (j) =>
      certifyDay(j, '2026-10-29', {
        revision: 2,
        submitter: 'sara',
        approver: 'maryam',
        certifier: 'reza',
        comment:
          'Revision 2 checked and certified with the three late stops in the cross-check',
      }),
  ],
];
