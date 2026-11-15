import { UnitStateMapping } from '../../reliability/entities/unit-state-mapping.entity';
import { toUnitStateMappingView } from './unit-state-mapping-v2.view';

const at = (iso: string) => new Date(iso);
const NOW = at('2026-11-15T08:00:00Z');

function mapping(patch: Partial<UnitStateMapping>): UnitStateMapping {
  return Object.assign(new UnitStateMapping(), {
    id: 'm1',
    tenantId: 't1',
    unitId: 'u1',
    signalId: 's1',
    rules: [{ match: 'RUN', state: 'running' }],
    thresholds: null,
    expectedIntervalSeconds: 10,
    jitterSeconds: 2,
    staleAfterIntervals: 3,
    isHeartbeat: true,
    version: 2,
    notes: null,
    effectiveFrom: at('2026-10-17T06:00:00Z'),
    effectiveTo: null,
    ...patch,
  });
}

// UI review 51.7 (owner D24, X-4): the server marks the mapping version in force; the screen no longer reads an open end as "In force"
describe('unit state mapping view: inForce', () => {
  it('an open-ended version that has started is in force', () => {
    expect(toUnitStateMappingView(mapping({}), NOW).inForce).toBe(true);
  });

  it('a version that starts later is not in force, even with an open end', () => {
    expect(
      toUnitStateMappingView(
        mapping({ effectiveFrom: at('2026-12-01T00:00:00Z') }),
        NOW,
      ).inForce,
    ).toBe(false);
  });

  it('an ended version is not in force; the end is exclusive', () => {
    expect(
      toUnitStateMappingView(
        mapping({ effectiveTo: at('2026-11-01T00:00:00Z') }),
        NOW,
      ).inForce,
    ).toBe(false);
    expect(
      toUnitStateMappingView(mapping({ effectiveTo: NOW }), NOW).inForce,
    ).toBe(false);
  });

  it('the version a later one replaces stays in force until that one starts', () => {
    expect(
      toUnitStateMappingView(
        mapping({ effectiveTo: at('2026-12-01T00:00:00Z') }),
        NOW,
      ).inForce,
    ).toBe(true);
  });

  it('keeps the other fields, with heartbeat staleness and ISO instants', () => {
    const view = toUnitStateMappingView(mapping({}), NOW);
    expect(view).toMatchObject({
      id: 'm1',
      unitId: 'u1',
      signalId: 's1',
      version: 2,
      thresholds: null,
      staleAfterSeconds: 32,
      effectiveFrom: '2026-10-17T06:00:00.000Z',
      effectiveTo: null,
    });
    expect(
      toUnitStateMappingView(mapping({ isHeartbeat: false }), NOW)
        .staleAfterSeconds,
    ).toBeNull();
  });
});
