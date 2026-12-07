import { EntityManager } from 'typeorm';
import { PeriodProductSlice } from './entities/period-product-slice.entity';
import {
  carrySignalSummaries,
  SIGNAL_SUMMARIES_NOT_CARRIED,
} from './slice-summary-carry';

const FROM = new Date('2026-11-03T02:30:00Z');
const TO = new Date('2026-11-03T14:30:00Z');

const stale = (id: string, productId: string, windowTo = TO) =>
  ({ id, productId, windowFrom: FROM, windowTo }) as PeriodProductSlice;

function managerWith(summarySlices: string[]) {
  const calls: Array<{ sql: string; params: unknown[] }> = [];
  const manager = {
    query: (sql: string, params: unknown[]) => {
      calls.push({ sql, params });
      const has =
        sql.startsWith('SELECT') && summarySlices.includes(String(params[0]));
      return Promise.resolve(has ? [{ '?column?': 1 }] : []);
    },
  } as unknown as EntityManager;
  return { manager, calls };
}

describe('carrySignalSummaries (P3 fix wave)', () => {
  it('moves the rows to the new slice of the same product and window', async () => {
    const { manager, calls } = managerWith(['old']);
    const inserted = new Map([
      ['p1', { id: 'new', productId: 'p1', windowFrom: FROM, windowTo: TO }],
    ]);
    const warnings = await carrySignalSummaries(
      manager,
      [stale('old', 'p1')],
      inserted,
    );
    expect(warnings).toEqual([]);
    expect(calls).toEqual([
      {
        sql: expect.stringContaining('UPDATE') as string,
        params: ['old', 'new'],
      },
    ]);
  });

  it('warns when the new slice has another window and the retired one has summaries', async () => {
    const { manager, calls } = managerWith(['old']);
    const inserted = new Map([
      [
        'p1',
        {
          id: 'new',
          productId: 'p1',
          windowFrom: FROM,
          windowTo: new Date(TO.getTime() - 3600_000),
        },
      ],
    ]);
    const warnings = await carrySignalSummaries(
      manager,
      [stale('old', 'p1')],
      inserted,
    );
    expect(warnings).toEqual([
      expect.objectContaining({
        code: SIGNAL_SUMMARIES_NOT_CARRIED,
        detail: { sliceIds: ['old'] },
      }),
    ]);
    expect(calls.some((call) => call.sql.startsWith('UPDATE'))).toBe(false);
  });

  it('says nothing for a retired slice without summaries', async () => {
    const { manager } = managerWith([]);
    expect(
      await carrySignalSummaries(manager, [stale('old', 'p2')], new Map()),
    ).toEqual([]);
  });
});
