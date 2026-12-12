import {
  cadenceCheck,
  codeMappingCheck,
  messageTypesCheck,
} from './readiness-intake-checks';

describe('intake readiness checks (7.8)', () => {
  it('cadence: a row in force is ready; a PLA unit (declared, gateway active) without one needs attention; else the computed basis', () => {
    expect(
      cadenceCheck({
        cadence: { grain: 'shift', fromDate: '2026-11-01' },
        plaUnit: true,
      }),
    ).toMatchObject({
      status: 'ready',
      detail: 'PLA per shift from 2026-11-01',
    });
    expect(
      cadenceCheck({
        cadence: { grain: 'day', fromDate: '2026-11-03' },
        plaUnit: false,
      }),
    ).toMatchObject({ status: 'ready', detail: 'PLA per day from 2026-11-03' });
    expect(cadenceCheck({ cadence: null, plaUnit: true })).toMatchObject({
      id: 'cadence',
      stepId: 'cadence',
      label: 'PLA cadence',
      status: 'needs_attention',
    });
    expect(cadenceCheck({ cadence: null, plaUnit: false })).toMatchObject({
      status: 'ready',
      detail: 'Computed basis: one period per shift',
    });
  });

  it('message types: no active gateway is missing; a declared unit needs declared loss accounting; a computed unit needs a signal', () => {
    expect(
      messageTypesCheck({
        basis: 'declared',
        gateways: 0,
        plaUnit: false,
        signals: 0,
      }).status,
    ).toBe('missing');
    expect(
      messageTypesCheck({
        basis: 'declared',
        gateways: 1,
        plaUnit: false,
        signals: 3,
      }).status,
    ).toBe('needs_attention');
    expect(
      messageTypesCheck({
        basis: 'declared',
        gateways: 1,
        plaUnit: true,
        signals: 0,
      }).status,
    ).toBe('ready');
    expect(
      messageTypesCheck({
        basis: 'computed',
        gateways: 1,
        plaUnit: false,
        signals: 0,
      }).status,
    ).toBe('needs_attention');
    expect(
      messageTypesCheck({
        basis: 'computed',
        gateways: 1,
        plaUnit: false,
        signals: 2,
      }),
    ).toMatchObject({
      status: 'ready',
      label: 'MQTT message types for the unit',
      stepId: 'connection',
    });
  });

  it('code mapping: open unknown codes, equipment or products need attention with the counts', () => {
    expect(
      codeMappingCheck({
        unknown_code: 2,
        unknown_equipment: 0,
        unknown_product: 1,
      }),
    ).toMatchObject({
      status: 'needs_attention',
      label: 'Gateway codes mapped',
      detail:
        'Open items on this unit’s events: 2 unknown reason codes, 1 unknown product',
    });
    expect(
      codeMappingCheck({
        unknown_code: 0,
        unknown_equipment: 0,
        unknown_product: 0,
      }).status,
    ).toBe('ready');
  });
});
