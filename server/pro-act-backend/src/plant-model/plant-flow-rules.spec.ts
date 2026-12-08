import { assertRouteQuantities } from './plant-flow-rules';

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

  it('a route without a buffer needs no refill rate', () => {
    expect(codeOf({ feedShare: '0.5' })).toBeNull();
  });
});
