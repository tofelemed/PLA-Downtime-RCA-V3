import { FLOW_LOOKBACK_MS } from './flow-inputs.loader';
import {
  assertRouteQuantities,
  MAX_BUFFER_REFILL_HOURS,
} from './plant-flow-rules';

const BUFFER = {
  usableInventory: '28',
  inventoryUom: 't',
  drawRatePerHour: '28',
};

const codeOf = (body: Parameters<typeof assertRouteQuantities>[0]) => {
  try {
    assertRouteQuantities(body);
    return null;
  } catch (error) {
    const response = (error as { getResponse?: () => unknown }).getResponse?.();
    return (response as { code?: string } | undefined)?.code ?? 'thrown';
  }
};

describe('route quantities (7.7b, F05)', () => {
  it('a buffer without a refill rate is 422 BUFFER_REFILL_REQUIRED; with one it passes', () => {
    expect(codeOf(BUFFER)).toBe('BUFFER_REFILL_REQUIRED');
    expect(codeOf({ ...BUFFER, refillRatePerHour: '0' })).toBe(
      'BUFFER_REFILL_REQUIRED',
    );
    expect(codeOf({ ...BUFFER, refillRatePerHour: '14' })).toBeNull();
  });

  it('a refill slower than the flow lookback is 422 BUFFER_REFILL_TOO_SLOW (security review of 7.7b)', () => {
    expect(MAX_BUFFER_REFILL_HOURS * 3_600_000).toBe(FLOW_LOOKBACK_MS);
    expect(codeOf({ ...BUFFER, refillRatePerHour: '0.0001' })).toBe(
      'BUFFER_REFILL_TOO_SLOW',
    );
    expect(codeOf({ ...BUFFER, refillRatePerHour: '0.16' })).toBe(
      'BUFFER_REFILL_TOO_SLOW',
    );
    expect(codeOf({ ...BUFFER, refillRatePerHour: '0.17' })).toBeNull();
    const limits = {
      maxOperatingLevel: '100',
      minOperatingLevel: '10',
      inventoryUom: 't',
      drawRatePerHour: '28',
    };
    expect(codeOf({ ...limits, refillRatePerHour: '0.5' })).toBe(
      'BUFFER_REFILL_TOO_SLOW',
    );
    expect(codeOf({ ...limits, refillRatePerHour: '1' })).toBeNull();
  });

  it('a route without a buffer needs no refill rate', () => {
    expect(codeOf({ feedShare: '0.5' })).toBeNull();
  });
});
