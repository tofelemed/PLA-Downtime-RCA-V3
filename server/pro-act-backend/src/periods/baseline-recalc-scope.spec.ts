import {
  baselineRecalcScope,
  revaluationWindow,
  VALUATION_SUBJECTS,
} from './baseline-recalc-scope';
import { OPEN_ENDED } from './period-recalc';

const FROM = '2027-03-01T00:00:00.000Z';
const TO = '2027-04-01T00:00:00.000Z';
const units = new Map([
  ['profile-1', 'unit-1'],
  ['profile-2', 'unit-2'],
]);

describe('baselineRecalcScope (LA-03)', () => {
  it('a profile change recalculates its unit over the effective interval', () => {
    const scope = baselineRecalcScope(
      'profile-1',
      {
        subject: 'profile',
        unitId: 'unit-1',
        effectiveFrom: FROM,
        effectiveTo: TO,
      },
      { profileUnits: units, importWindow: null },
    );
    expect(scope).toEqual({
      unitIds: ['unit-1'],
      from: new Date(FROM),
      to: new Date(TO),
    });
  });

  it('a transition standard (LA-08) recalculates its unit over its interval', () => {
    const scope = baselineRecalcScope(
      'standard-1',
      {
        subject: 'transition_standard',
        unitId: 'unit-2',
        effectiveFrom: FROM,
        effectiveTo: null,
      },
      { profileUnits: units, importWindow: null },
    );
    expect(scope).toEqual({
      unitIds: ['unit-2'],
      from: new Date(FROM),
      to: OPEN_ENDED,
    });
  });

  it.each(['unit_stream', 'stream_run'])(
    'a %s change (SME E6) recalculates its unit over its interval',
    (subject) => {
      const scope = baselineRecalcScope(
        'stream-1',
        {
          subject,
          unitId: 'unit-3',
          effectiveFrom: FROM,
          effectiveTo: '2027-02-01T00:00:00.000Z',
        },
        { profileUnits: units, importWindow: null },
      );
      expect(scope).toEqual({
        unitIds: ['unit-3'],
        from: new Date(FROM),
        to: new Date('2027-02-01T00:00:00.000Z'),
      });
    },
  );

  it('7.7c (F03): a plant_flow change recalculates the named unit and its downstream closure to the buffered end', () => {
    const scope = baselineRecalcScope(
      'route-1',
      {
        subject: 'plant_flow',
        unitId: 'unit-3',
        effectiveFrom: FROM,
        effectiveTo: TO,
      },
      {
        profileUnits: units,
        importWindow: null,
        flowClosure: {
          unitIds: ['unit-4', 'unit-3', 'unit-5'],
          to: new Date('2027-04-01T14:00:00.000Z'),
        },
      },
    );
    expect(scope).toEqual({
      unitIds: ['unit-3', 'unit-4', 'unit-5'],
      from: new Date(FROM),
      to: new Date('2027-04-01T14:00:00.000Z'),
    });
  });

  it('7.7c: a plant_flow change without a closure lookup still recalculates its unit over the window', () => {
    const scope = baselineRecalcScope(
      'level-1',
      { subject: 'plant_flow', unitId: 'unit-3', effectiveFrom: FROM },
      { profileUnits: units, importWindow: null },
    );
    expect(scope).toEqual({
      unitIds: ['unit-3'],
      from: new Date(FROM),
      to: OPEN_ENDED,
    });
  });

  it('a rate change finds the unit through its profile; an open-ended rate covers every later period, future ones included', () => {
    const scope = baselineRecalcScope(
      'profile-2',
      { subject: 'rate', effectiveFrom: FROM, effectiveTo: null },
      { profileUnits: units, importWindow: null },
    );
    expect(scope).toEqual({
      unitIds: ['unit-2'],
      from: new Date(FROM),
      to: OPEN_ENDED,
    });
  });

  it('a valuation rate of a cost code (no profile) recalculates every unit of the tenant', () => {
    const scope = baselineRecalcScope(
      'impact-code-9',
      { subject: 'valuation_rate', effectiveFrom: FROM, effectiveTo: TO },
      { profileUnits: units, importWindow: null },
    );
    expect(scope).toEqual({
      unitIds: null,
      from: new Date(FROM),
      to: new Date(TO),
    });
  });

  it('an applied import recalculates the units of its profiles over the imported rates’ window', () => {
    const scope = baselineRecalcScope(
      'import-1',
      { subject: 'rate_import', profileIds: ['profile-1', 'profile-2'] },
      { profileUnits: units, importWindow: { from: new Date(FROM), to: null } },
    );
    expect(scope).toEqual({
      unitIds: ['unit-1', 'unit-2'],
      from: new Date(FROM),
      to: OPEN_ENDED,
    });
  });

  it('nothing to recalculate when the profile or the imported window is unknown', () => {
    expect(
      baselineRecalcScope(
        'missing',
        { subject: 'rate', effectiveFrom: FROM, effectiveTo: TO },
        { profileUnits: units, importWindow: null },
      ),
    ).toBeNull();
    expect(
      baselineRecalcScope(
        'import-2',
        { subject: 'rate_import', profileIds: ['profile-1'] },
        { profileUnits: units, importWindow: null },
      ),
    ).toBeNull();
  });

  // review focus 4 (USD only, owner decision 9): an FX message queued before the deploy is a no-op
  it('a BaselineChanged message for an FX rate queued before USD-only recalculates nothing', () => {
    expect(
      baselineRecalcScope(
        'fx-0001',
        { subject: 'fx_rate', effectiveFrom: '2026-10-01T00:00:00Z' },
        { profileUnits: new Map(), importWindow: null },
      ),
    ).toBeNull();
    expect(VALUATION_SUBJECTS).toEqual(['valuation_policy', 'demand_status']);
  });

  it('a valuation policy revalues exactly its validity, no month widening', () => {
    expect(
      revaluationWindow(
        new Date('2026-11-01T02:30:00Z'),
        new Date('2026-12-01T02:30:00Z'),
      ),
    ).toEqual({
      from: new Date('2026-11-01T02:30:00Z'),
      to: new Date('2026-12-01T02:30:00Z'),
    });
  });

  it('SME V7: a valuation policy or demand status revalues every unit over its validity', () => {
    for (const subject of ['valuation_policy', 'demand_status']) {
      const scope = baselineRecalcScope(
        'x',
        { subject, effectiveFrom: FROM, effectiveTo: null },
        { profileUnits: units, importWindow: null },
      );
      expect(scope).toEqual({
        unitIds: null,
        from: new Date(FROM),
        to: OPEN_ENDED,
      });
    }
  });
});
