import { LossEvent } from '../domain/accounting/accounting.types';
import {
  componentOf,
  reasonComponentKey,
  ReasonFacts,
  resolveComponents,
} from './reason-components-as-of';

const OCT_1 = new Date('2026-10-01T00:00:00Z');
const NOV_1 = new Date('2026-11-01T00:00:00Z');
const NOV_3 = new Date('2026-11-03T04:30:00Z');
const NOV_20 = new Date('2026-11-20T00:00:00Z');
const NOV_25 = new Date('2026-11-25T04:30:00Z');

function event(
  id: string,
  start: Date,
  over: Partial<LossEvent> = {},
): LossEvent {
  return {
    eventId: id,
    revisionId: null,
    revision: null,
    occurrenceId: id,
    physicalType: 'production_loss',
    start,
    end: null,
    scheduleClass: 'unplanned',
    oeeComponent: 'none',
    impactMode: 'measured',
    impactFraction: null,
    quantity: '10',
    reasonCodeId: 'FEED',
    impactCodeId: null,
    failureMode: null,
    ...over,
  };
}

function facts(over: Partial<ReasonFacts> = {}): ReasonFacts {
  return {
    plantCodes: new Map([['FEED', 'performance']]),
    rules: [],
    versions: [
      {
        codeId: 'FEED',
        version: 1,
        component: 'availability',
        effectiveFrom: OCT_1,
        effectiveTo: NOV_20,
      },
      {
        codeId: 'FEED',
        version: 2,
        component: 'performance',
        effectiveFrom: NOV_20,
        effectiveTo: null,
      },
    ],
    userSetEvents: new Set(),
    ...over,
  };
}

describe('componentOf (5.5, D02)', () => {
  it('order: plant check, override, rule, version default', () => {
    expect(
      componentOf({
        plantCode: true,
        override: null,
        rule: 'quality',
        versionDefault: 'availability',
      }),
    ).toEqual({ component: 'quality', flag: null });
    expect(
      componentOf({
        plantCode: false,
        override: 'quality',
        rule: null,
        versionDefault: null,
      }),
    ).toEqual({ component: null, flag: 'reason_not_plant_code' });
    expect(
      componentOf({
        plantCode: true,
        override: 'performance',
        rule: 'quality',
        versionDefault: 'availability',
      }),
    ).toEqual({ component: 'performance', flag: null });
    expect(
      componentOf({
        plantCode: true,
        override: null,
        rule: null,
        versionDefault: 'availability',
      }),
    ).toEqual({ component: 'availability', flag: null });
  });

  it('a value that is not availability, performance or quality is no component', () => {
    expect(
      componentOf({
        plantCode: true,
        override: 'none',
        rule: 'idle',
        versionDefault: null,
      }),
    ).toEqual({ component: null, flag: null });
  });
});

describe('resolveComponents (5.5, D02)', () => {
  it('keys each (event, reason) pair as eventId:reasonCodeId', () => {
    expect(reasonComponentKey('e1', 'FEED')).toBe('e1:FEED');
  });

  it('each event takes the code version in force at its own start', () => {
    const resolved = resolveComponents(
      [event('e1', NOV_3), event('e2', NOV_25)],
      facts(),
    );
    expect(resolved.reasonComponents).toEqual({
      'e1:FEED': 'availability',
      'e2:FEED': 'performance',
    });
    expect(resolved.notPlantCodes).toEqual([]);
  });

  it('an event before the first version takes the first version', () => {
    const early = new Date('2026-09-01T00:00:00Z');
    const resolved = resolveComponents([event('e1', early)], facts());
    expect(resolved.reasonComponents).toEqual({ 'e1:FEED': 'availability' });
  });

  it('a code without version history takes its live default', () => {
    const resolved = resolveComponents(
      [event('e1', NOV_3)],
      facts({ versions: [] }),
    );
    expect(resolved.reasonComponents).toEqual({ 'e1:FEED': 'performance' });
  });

  it('a reason_to_oee rule in force at the event start wins over the version default', () => {
    const rule = {
      id: 'rule-1',
      ruleKind: 'reason_to_oee',
      sourceCodeId: 'FEED',
      version: 1,
      targetValue: 'quality',
      effectiveFrom: NOV_1,
      effectiveTo: null,
    };
    const early = new Date('2026-10-15T00:00:00Z');
    const resolved = resolveComponents(
      [event('e1', NOV_3), event('e0', early)],
      facts({ rules: [rule] }),
    );
    expect(resolved.reasonComponents).toEqual({
      'e0:FEED': 'availability',
      'e1:FEED': 'quality',
    });
  });

  it('a user-set component overrides on a single-reason event only', () => {
    const weights = [
      { reasonCodeId: 'FEED', weight: '0.6' },
      { reasonCodeId: 'MECH', weight: '0.4' },
    ];
    const resolved = resolveComponents(
      [
        event('e1', NOV_3, { oeeComponent: 'quality' }),
        event('e2', NOV_3, { oeeComponent: 'quality', reasonWeights: weights }),
      ],
      facts({
        plantCodes: new Map([
          ['FEED', 'performance'],
          ['MECH', 'availability'],
        ]),
        userSetEvents: new Set(['e1', 'e2']),
      }),
    );
    expect(resolved.reasonComponents).toEqual({
      'e1:FEED': 'quality',
      'e2:FEED': 'availability',
      'e2:MECH': 'availability',
    });
  });

  it('a code that is not one of the plant codes has no component and is listed', () => {
    const resolved = resolveComponents(
      [event('e1', NOV_3, { reasonCodeId: 'SHARED' })],
      facts(),
    );
    expect(resolved.reasonComponents).toEqual({ 'e1:SHARED': null });
    expect(resolved.notPlantCodes).toEqual(['e1:SHARED']);
  });
});
