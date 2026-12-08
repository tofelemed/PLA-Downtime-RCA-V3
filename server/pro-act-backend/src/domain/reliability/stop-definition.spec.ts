import { Dec } from '../actuals/decimal';
import type { LossEvent } from '../accounting/loss-event.types';
import {
  isFunctionalFailure,
  isStopEvent,
  isStopOccurrence,
  isUnplannedClass,
  isUnplannedStop,
  mtbfExposure,
  STOP_OCCURRENCE_SQL,
  UNPLANNED_STOP_SQL,
} from './stop-definition';

const at = (hhmm: string) => new Date(`2026-11-03T${hhmm}:00Z`);
const POLICY = { microStopSeconds: 60 };

function event(over: Partial<LossEvent> = {}): LossEvent {
  return {
    eventId: 'e1',
    revisionId: null,
    revision: null,
    occurrenceId: 'o1',
    physicalType: 'downtime',
    start: at('10:00'),
    end: at('11:00'),
    scheduleClass: 'unplanned',
    oeeComponent: 'availability',
    impactMode: 'full_stop',
    impactFraction: null,
    quantity: null,
    reasonCodeId: null,
    impactCodeId: null,
    failureMode: null,
    ...over,
  };
}

const seconds = (from: string, s: number) => ({
  start: new Date(`2026-11-03T${from}Z`),
  end: new Date(Date.parse(`2026-11-03T${from}Z`) + s * 1000),
});

describe('stop definition (D-P7-4)', () => {
  it('a stop is downtime with stopping impact; slowdowns, standby and derates are not', () => {
    expect(isStopEvent(event())).toBe(true);
    expect(isStopEvent(event({ impactMode: 'fractional' }))).toBe(false);
    expect(isStopEvent(event({ impactMode: 'none' }))).toBe(false);
    expect(isStopEvent(event({ physicalType: 'slowdown' }))).toBe(false);
  });

  it('unplanned = unplanned or not classified; planned and external are not', () => {
    expect(
      ['unplanned', 'unknown', 'planned', 'external'].map(isUnplannedClass),
    ).toEqual([true, true, false, false]);
    expect(
      isUnplannedStop({ physicalType: 'downtime', scheduleClass: 'unknown' }),
    ).toBe(true);
    expect(
      isUnplannedStop({
        physicalType: 'downtime',
        scheduleClass: 'unplanned',
        impactMode: 'fractional',
      }),
    ).toBe(false);
  });

  it('failure: FailureWO, or an unplanned stop with critical / degraded severity or a mode and no severity', () => {
    const stop = {
      eventType: null,
      physicalType: 'downtime',
      scheduleClass: 'unknown',
    };
    expect(
      isFunctionalFailure({
        ...stop,
        failureMode: 'electrical',
        failureSeverity: 'degraded',
      }),
    ).toBe(true);
    expect(isFunctionalFailure({ ...stop, failureMode: 'overheating' })).toBe(
      true,
    );
    expect(
      isFunctionalFailure({
        ...stop,
        failureMode: 'wear',
        failureSeverity: 'incipient',
      }),
    ).toBe(false);
    expect(
      isFunctionalFailure({
        ...stop,
        failureMode: null,
        failureSeverity: 'critical',
      }),
    ).toBe(true);
    expect(
      isFunctionalFailure({
        ...stop,
        scheduleClass: 'planned',
        failureMode: 'wear',
      }),
    ).toBe(false);
    expect(
      isFunctionalFailure({
        eventType: 'FailureWO',
        physicalType: 'advisory',
        scheduleClass: 'planned',
        failureMode: null,
      }),
    ).toBe(true);
  });

  it('failure needs no stopping impact (ISO 14224): a standby or derated failure counts, as in failure_events_v', () => {
    const failure = {
      eventType: null,
      physicalType: 'downtime',
      scheduleClass: 'unplanned',
      failureMode: null,
    };
    expect(
      isFunctionalFailure({
        ...failure,
        impactMode: 'none',
        failureSeverity: 'critical',
      }),
    ).toBe(true);
    expect(
      isFunctionalFailure({
        ...failure,
        impactMode: 'fractional',
        failureSeverity: 'degraded',
      }),
    ).toBe(true);
    expect(
      isUnplannedStop({
        physicalType: 'downtime',
        scheduleClass: 'unplanned',
        impactMode: 'none',
      }),
    ).toBe(false);
  });

  it('the occurrence length decides: a split 40 s + 30 s occurrence is a stop at 60 s, a 40 s one is micro', () => {
    const short = event({ ...seconds('10:00:00', 40) });
    expect(isStopOccurrence([short], POLICY, at('12:00'))).toBe(false);
    const second = event({ eventId: 'e2', ...seconds('10:00:40', 30) });
    expect(isStopOccurrence([short, second], POLICY, at('12:00'))).toBe(true);
  });

  it('trip codes and functional failures are never micro; an asset class threshold applies', () => {
    const short = event({ ...seconds('10:00:00', 40) });
    expect(
      isStopOccurrence(
        [{ ...short, reasonCode: 'TRIP' }],
        { ...POLICY, tripReasonCodes: [' trip '] },
        at('12:00'),
      ),
    ).toBe(true);
    expect(
      isStopOccurrence(
        [{ ...short, failureSeverity: 'critical' }],
        POLICY,
        at('12:00'),
      ),
    ).toBe(true);
    const pump = event({ ...seconds('10:00:00', 90), assetClass: 'Pump' });
    expect(
      isStopOccurrence(
        [pump],
        { ...POLICY, microStopSecondsByAssetClass: { pump: 120 } },
        at('12:00'),
      ),
    ).toBe(false);
  });

  it('an open occurrence counts to asOf; no approved policy keeps every stop (OD7)', () => {
    const open = event({ start: at('10:00'), end: null });
    expect(
      isStopOccurrence([open], POLICY, new Date('2026-11-03T10:00:30Z')),
    ).toBe(false);
    expect(
      isStopOccurrence([open], POLICY, new Date('2026-11-03T10:01:00Z')),
    ).toBe(true);
    expect(
      isStopOccurrence(
        [event({ ...seconds('10:00:00', 5) })],
        null,
        at('12:00'),
      ),
    ).toBe(true);
    expect(
      isStopOccurrence(
        [event({ impactMode: 'fractional' })],
        null,
        at('12:00'),
      ),
    ).toBe(false);
  });

  it('MTBF exposure: scheduled minus stop seconds, net of unknown time, never below 0 (D10)', () => {
    expect(
      mtbfExposure({
        scheduledSeconds: new Dec(43_200),
        stopSeconds: new Dec(13_200),
      }).toString(),
    ).toBe('30000');
    expect(
      mtbfExposure({
        scheduledSeconds: new Dec(43_200),
        stopSeconds: new Dec(13_200),
        unknownSeconds: new Dec(3_600),
      }).toString(),
    ).toBe('26400');
    expect(
      mtbfExposure({
        scheduledSeconds: new Dec(3_600),
        stopSeconds: new Dec(3_600),
        unknownSeconds: new Dec(1_800),
      }).toString(),
    ).toBe('0');
  });

  it('the SQL fragments name the alias they are given and take no parameter', () => {
    expect(UNPLANNED_STOP_SQL('x')).toContain(
      `x."schedule_class" IN ('unplanned', 'unknown')`,
    );
    const occurrence = STOP_OCCURRENCE_SQL('ev');
    expect(occurrence).toContain('ev."occurrence_id"');
    expect(occurrence).toContain(`'oee_policy'`);
    expect(occurrence).not.toMatch(/\$\d/);
  });
});
