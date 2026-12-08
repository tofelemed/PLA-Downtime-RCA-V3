import { EntityManager } from 'typeorm';
import {
  FLOW_LOOKBACK_MS,
  recalcEndThroughBuffers,
} from './flow-inputs.loader';

const TO = new Date('2026-11-02T00:00:00.000Z');

/** A manager whose only query returns the buffered routes into the units. */
const managerWith = (
  rows: Array<{ usable_inventory: string | null; refill_rate: string | null }>,
) =>
  ({
    query: () =>
      Promise.resolve(
        rows.map((r) => ({ ...r, min_level: null, max_level: null })),
      ),
  }) as unknown as EntityManager;

const endOf = (
  rows: Array<{ usable_inventory: string | null; refill_rate: string | null }>,
  to: Date | null = TO,
) =>
  recalcEndThroughBuffers(managerWith(rows), {
    tenantId: 't',
    unitIds: ['u'],
    to,
  });

describe('recalcEndThroughBuffers (D-P7-8, security review of 7.7b)', () => {
  it('extends by usable inventory ÷ refill rate', async () => {
    const end = await endOf([{ usable_inventory: '28', refill_rate: '2' }]);
    expect(end?.toISOString()).toBe('2026-11-02T14:00:00.000Z');
  });

  it('a tiny refill rate is clamped to the flow lookback, never years ahead', async () => {
    const end = await endOf([
      { usable_inventory: '28', refill_rate: '0.0001' },
      { usable_inventory: '99999999999999', refill_rate: '0.00000001' },
    ]);
    expect(end?.getTime()).toBe(TO.getTime() + FLOW_LOOKBACK_MS);
    expect(() => end?.toISOString()).not.toThrow();
  });

  it('no refill rate takes the lookback; an open end stays open', async () => {
    const end = await endOf([{ usable_inventory: '28', refill_rate: null }]);
    expect(end?.getTime()).toBe(TO.getTime() + FLOW_LOOKBACK_MS);
    await expect(
      endOf([{ usable_inventory: '28', refill_rate: '2' }], null),
    ).resolves.toBeNull();
  });

  it('an end past the last valid instant keeps the change end instead of an Invalid Date', async () => {
    const last = new Date(8.64e15 - 1000);
    const end = await endOf(
      [{ usable_inventory: '28', refill_rate: '2' }],
      last,
    );
    expect(end?.getTime()).toBe(last.getTime());
    expect(() => end?.toISOString()).not.toThrow();
  });
});
