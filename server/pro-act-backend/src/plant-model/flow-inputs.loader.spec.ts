import { EntityManager } from 'typeorm';
import {
  FLOW_LOOKBACK_MS,
  recalcEndThroughBuffers,
} from './flow-inputs.loader';

const TO = new Date('2026-11-02T00:00:00.000Z');

interface Row {
  usable_inventory: string | null;
  refill_rate: string | null;
  draw_rate?: string | null;
}

/** A manager whose only query returns the buffered routes into the units (draw rate 28 t/h unless given). */
const managerWith = (rows: Row[]) =>
  ({
    query: () =>
      Promise.resolve(
        rows.map((r) => ({
          draw_rate: '28',
          ...r,
          min_level: null,
          max_level: null,
        })),
      ),
  }) as unknown as EntityManager;

const endOf = (rows: Row[], to: Date | null = TO) =>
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

  it('review part 2 M2: a stored route without refill rate extends by its cover (usable ÷ draw: 28 t at 28 t/h = 1 h), not the lookback; an open end stays open', async () => {
    const end = await endOf([{ usable_inventory: '28', refill_rate: null }]);
    expect(end?.toISOString()).toBe('2026-11-02T01:00:00.000Z');
    await expect(
      endOf([{ usable_inventory: '28', refill_rate: '2' }], null),
    ).resolves.toBeNull();
  });

  it('a route without refill rate or draw rate takes the lookback', async () => {
    const end = await endOf([
      { usable_inventory: '28', refill_rate: null, draw_rate: null },
    ]);
    expect(end?.getTime()).toBe(TO.getTime() + FLOW_LOOKBACK_MS);
  });

  it('review part 2 M2: chained buffers add up (10 h + 10 h refill → 20 h), capped at the lookback', async () => {
    const end = await endOf([
      { usable_inventory: '20', refill_rate: '2' },
      { usable_inventory: '20', refill_rate: '2' },
    ]);
    expect(end?.toISOString()).toBe('2026-11-02T20:00:00.000Z');
    const capped = await endOf([
      { usable_inventory: '28', refill_rate: '0.2' },
      { usable_inventory: '28', refill_rate: '0.2' },
    ]);
    expect(capped?.getTime()).toBe(TO.getTime() + FLOW_LOOKBACK_MS);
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
