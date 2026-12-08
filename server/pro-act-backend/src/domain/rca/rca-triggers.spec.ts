import { RCA_POLICY_DEFAULT } from './rca-policy';
import { evaluateTriggers, TriggerContext, TriggerEvent } from './rca-triggers';

/** D05 (7.4): the duration trigger measures the whole stop occurrence, classified or not (D-P7-4). */
const NOW = new Date('2026-11-03T12:00:00Z');

function event(over: Partial<TriggerEvent> = {}): TriggerEvent {
  return {
    eventId: 'e1',
    occurrenceId: 'occ-1',
    unitId: 'u1',
    assetId: 'P-101',
    physicalType: 'downtime',
    scheduleClass: 'unplanned',
    physicalState: 'closed',
    eventType: 'ProductionLoss',
    failureMode: null,
    start: new Date('2026-11-03T04:30:00Z'),
    end: new Date('2026-11-03T06:00:00Z'),
    facts: { physicalType: 'downtime' },
    ...over,
  };
}

const context = (extra: Partial<TriggerContext> = {}): TriggerContext => ({
  now: NOW,
  policy: { ...RCA_POLICY_DEFAULT, durationThresholdSeconds: 7_200 },
  policyRef: { id: 'p1', version: 1 },
  rules: [],
  recentFailures: 1,
  ...extra,
});

const duration = (e: TriggerEvent, extra: Partial<TriggerContext> = {}) =>
  evaluateTriggers(e, context(extra)).find((c) => c.trigger === 'duration');

describe('RCA duration trigger per occurrence (D05)', () => {
  it('a stop split 1.5 h + 1 h fires the 2 h trigger on its second part, keyed by the occurrence', () => {
    const second = event({
      eventId: 'e2',
      start: new Date('2026-11-03T06:00:00Z'),
      end: new Date('2026-11-03T07:00:00Z'),
    });
    const fired = duration(second, { occurrenceSeconds: 9_000 });
    expect(fired?.idempotencyKey).toContain(':duration:occ-1');
    expect(fired).toMatchObject({
      provisional: false,
      detail: {
        seconds: 9_000,
        occurrenceSeconds: 9_000,
        thresholdSeconds: 7_200,
        scheduleClass: 'unplanned',
      },
    });
    expect(duration(second)).toBeUndefined();
  });

  it('a closed part of an occurrence whose other part is still open is provisional', () => {
    expect(
      duration(event(), { occurrenceSeconds: 9_000, occurrenceOpen: true }),
    ).toMatchObject({ provisional: true });
  });

  it('a 2.5 h stop still classed unknown (MQTT default) fires with scheduleClass unknown; a 3 h planned stop does not', () => {
    const unknown = event({
      scheduleClass: 'unknown',
      end: new Date('2026-11-03T07:00:00Z'),
    });
    expect(duration(unknown)?.detail).toMatchObject({
      seconds: 9_000,
      scheduleClass: 'unknown',
    });
    const planned = event({
      scheduleClass: 'planned',
      end: new Date('2026-11-03T07:30:00Z'),
    });
    expect(duration(planned)).toBeUndefined();
  });

  it('a critical asset halves the threshold to 1 h for an unknown stop of 1.25 h', () => {
    const unknown = event({
      scheduleClass: 'unknown',
      end: new Date('2026-11-03T05:45:00Z'),
    });
    expect(duration(unknown)).toBeUndefined();
    expect(duration(unknown, { criticalAsset: true })?.detail).toMatchObject({
      seconds: 4_500,
      thresholdSeconds: 3_600,
    });
  });

  it('guard: a policy version before CA8 (repeatMatch not asset) still counts unplanned stops for the repeat trigger', () => {
    const kinds = evaluateTriggers(
      event({ failureMode: 'Seal leak' }),
      context({
        recentFailures: 3,
        policy: { ...RCA_POLICY_DEFAULT, repeatMatch: 'asset_and_mode' },
      }),
    ).map((c) => c.trigger);
    expect(kinds).toContain('repeat');
  });
});
