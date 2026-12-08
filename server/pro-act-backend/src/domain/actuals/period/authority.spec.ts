import { Dec, ZERO } from '../decimal';
import { parseSourceAuthority } from '../../../periods/policy-bodies';
import { selectAuthority } from './authority';
import { SourceAuthorityPolicy, SourceCandidate } from './period-actuals.types';

const window = {
  from: new Date('2027-03-01T06:00:00Z'),
  to: new Date('2027-03-01T14:00:00Z'),
};

const policy: SourceAuthorityPolicy = {
  measurement: 'output',
  productId: null,
  primarySource: 'pi_output_ef',
  fallback: {
    conditions: ['primary_bad_quality', 'primary_missing'],
    source: 'mqtt',
  },
  conflictTolerance: 0,
  overrideRole: 'integration_admin',
  lateDataWindowDays: 45,
};

const candidate = (
  overrides: Partial<SourceCandidate> = {},
): SourceCandidate => ({
  source: 'pi_output_ef',
  method: 'output_events',
  label: 'production_output_events',
  basis: 'gross',
  quantity: new Dec(100),
  reject: null,
  measured: new Dec(100),
  estimated: ZERO,
  uom: 't',
  available: true,
  observed: [{ start: window.from, end: window.to }],
  segments: [],
  findings: [],
  ...overrides,
});

describe('selectAuthority (SRC01, D05, T12)', () => {
  it('T12: primary and fallback both present → primary selected, conflict recorded, never summed', () => {
    const mqtt = candidate({
      source: 'mqtt',
      method: 'counter_delta',
      label: 'signal:m',
      quantity: new Dec(97),
    });
    const selection = selectAuthority(
      policy,
      { candidates: { pi_output_ef: candidate(), mqtt }, ambiguous: [] },
      window,
    );
    expect(selection.role).toBe('primary');
    expect(selection.selected?.quantity?.toString()).toBe('100');
    expect(selection.findings.map((f) => f.code)).toEqual(['source_conflict']);
    expect(selection.findings[0].detail).toMatchObject({
      selectedQuantity: '100',
      otherQuantity: '97',
    });
  });

  it('equal values within tolerance are no conflict', () => {
    const mqtt = candidate({ source: 'mqtt', quantity: new Dec(100.5) });
    const selection = selectAuthority(
      { ...policy, conflictTolerance: 0.01 },
      { candidates: { pi_output_ef: candidate(), mqtt }, ambiguous: [] },
      window,
    );
    expect(selection.findings).toEqual([]);
  });

  it('falls back when the primary has no data (primary_missing)', () => {
    const mqtt = candidate({ source: 'mqtt', quantity: new Dec(90) });
    const selection = selectAuthority(
      policy,
      {
        candidates: {
          pi_output_ef: candidate({
            available: false,
            quantity: null,
            observed: [],
          }),
          mqtt,
        },
        ambiguous: [],
      },
      window,
    );
    expect(selection.role).toBe('fallback');
    expect(selection.selected).toBe(mqtt);
    expect(selection.findings[0]).toMatchObject({
      code: 'fallback_used',
      severity: 'info',
    });
  });

  it('falls back on bad primary quality only when the fallback is complete', () => {
    const partial = candidate({
      quantity: new Dec(50),
      observed: [{ start: window.from, end: new Date('2027-03-01T10:00:00Z') }],
    });
    const complete = candidate({ source: 'mqtt', quantity: new Dec(90) });
    const incomplete = candidate({ source: 'mqtt', quantity: null });
    const set = (mqtt: SourceCandidate) => ({
      candidates: { pi_output_ef: partial, mqtt },
      ambiguous: [],
    });
    expect(selectAuthority(policy, set(complete), window).role).toBe(
      'fallback',
    );
    expect(selectAuthority(policy, set(incomplete), window).role).toBe(
      'primary',
    );
  });

  it('I07: a stored stale-only fallback reads as primary_missing and steps down for a primary without data', () => {
    const stored = parseSourceAuthority({
      ...policy,
      fallback: { conditions: ['primary_stale'], source: 'mqtt' },
    });
    const mqtt = candidate({ source: 'mqtt', quantity: new Dec(90) });
    const noData = candidate({
      available: false,
      quantity: null,
      observed: [],
    });
    const selection = selectAuthority(
      stored,
      { candidates: { pi_output_ef: noData, mqtt }, ambiguous: [] },
      window,
    );
    expect(selection.role).toBe('fallback');
    expect(selection.findings[0].detail).toMatchObject({
      reason: 'primary_missing',
    });
  });

  it('never switches without a configured condition', () => {
    const selection = selectAuthority(
      { ...policy, fallback: null },
      { candidates: { mqtt: candidate({ source: 'mqtt' }) }, ambiguous: [] },
      window,
    );
    expect(selection.selected).toBeNull();
  });

  it('reports ambiguous signals as a problem', () => {
    const selection = selectAuthority(
      policy,
      { candidates: {}, ambiguous: ['mqtt'] },
      window,
    );
    expect(selection.findings[0]).toMatchObject({
      code: 'ambiguous_signal',
      severity: 'problem',
    });
  });

  describe('stored versions naming a removed source (P8, review focus 2)', () => {
    const mqttOnly = () => ({
      candidates: {
        mqtt: candidate({ source: 'mqtt', quantity: new Dec(336) }),
      },
      ambiguous: [],
    });

    it('a stored primary pi_counter with an MQTT fallback on primary_missing uses MQTT (8.1a)', () => {
      const stored = parseSourceAuthority({
        ...policy,
        primarySource: 'pi_counter',
        fallback: { conditions: ['primary_missing'], source: 'mqtt' },
      });
      expect(selectAuthority(stored, mqttOnly(), window)).toMatchObject({
        role: 'fallback',
        selected: { source: 'mqtt' },
      });
    });

    it('a stored primary pi_rate without a fallback selects nothing and does not throw (8.1a)', () => {
      const stored = parseSourceAuthority({
        ...policy,
        primarySource: 'pi_rate',
        fallback: null,
      });
      expect(
        selectAuthority(stored, { candidates: {}, ambiguous: [] }, window)
          .selected,
      ).toBeNull();
    });

    it('a stored primary external_report without a fallback selects nothing (8.1b)', () => {
      const stored = parseSourceAuthority({
        ...policy,
        primarySource: 'external_report',
        fallback: null,
      });
      expect(selectAuthority(stored, mqttOnly(), window).selected).toBeNull();
    });
  });
});
