import {
  cadenceCheck,
  connectionCheck,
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

  it('message types: no active gateway is missing; a declared unit needs declared loss accounting; a computed unit needs no signal (2026-12-12)', () => {
    const facts = (
      basis: 'declared' | 'computed',
      gateways: number,
      plaUnit: boolean,
    ) => messageTypesCheck({ basis, gateways, plaUnit });
    expect(facts('declared', 0, false).status).toBe('missing');
    expect(facts('computed', 0, false).status).toBe('missing');
    expect(facts('declared', 1, false).status).toBe('needs_attention');
    expect(facts('declared', 1, true).status).toBe('ready');
    expect(facts('computed', 1, false)).toMatchObject({
      status: 'ready',
      label: 'MQTT message types for the unit',
      stepId: 'connection',
    });
  });

  it('connection: the selected connection must be an active MQTT one; else any active MQTT connection of the plant', () => {
    expect(
      connectionCheck({
        selected: { sourceType: 'mqtt', isActive: true },
        activeMqtt: 0,
      }).status,
    ).toBe('ready');
    expect(
      connectionCheck({
        selected: { sourceType: 'mqtt', isActive: false },
        activeMqtt: 3,
      }).status,
    ).toBe('needs_attention');
    expect(connectionCheck({ activeMqtt: 0 })).toMatchObject({
      id: 'connection',
      status: 'missing',
      label: 'Saved MQTT connection',
    });
    expect(connectionCheck({ activeMqtt: 2 })).toMatchObject({
      status: 'ready',
      detail: expect.stringContaining(
        '2 saved active MQTT connections',
      ) as unknown,
    });
  });
});
