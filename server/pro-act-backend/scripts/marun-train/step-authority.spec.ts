import { namesGatewayCounter } from './step-authority';

const policy = (signalSourceKey: string) => ({
  primarySource: 'mqtt',
  measurementHierarchy: {
    entries: [{ rank: 1, source: 'mqtt', signalSourceKey }],
  },
});

describe('Marun source authority (4.11b)', () => {
  it('is kept only when the MQTT primary names the gateway totaliser, not an older signal key', () => {
    expect(namesGatewayCounter(policy('MRN.HDPE.EXT1.FQ1001.TOT'))).toBe(true);
    expect(namesGatewayCounter(policy('EXT1-Throughput'))).toBe(false);
    expect(
      namesGatewayCounter({
        primarySource: 'pi_counter',
        measurementHierarchy: { entries: [] },
      }),
    ).toBe(false);
  });
});
