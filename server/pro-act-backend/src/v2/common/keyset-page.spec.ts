import { SelectQueryBuilder } from 'typeorm';
import { CursorCodec } from './cursor-codec';
import { keysetPage } from './keyset-page';

interface Row {
  id: string;
  planId: string;
}

const COLUMNS: Readonly<Record<string, string>> = {
  id: 'id',
  planId: 'plan_id',
  validFrom: 'valid_from',
  createdAt: 'created_at',
};

/** A query builder stub over plan versions: records filters, order and parameters; answers `rows`. */
function builder(rows: Row[], stored = '2027-03-02 02:30:00.123456+00') {
  const wheres: string[] = [];
  const orders: Array<[string, string]> = [];
  const parameters: Record<string, unknown> = {};
  const qb: Record<string, unknown> = {
    expressionMap: {
      mainAlias: {
        metadata: {
          tablePath: 'plan_versions',
          findColumnWithPropertyName: (property: string) =>
            COLUMNS[property] ? { databaseName: COLUMNS[property] } : undefined,
        },
      },
    },
    connection: { query: () => Promise.resolve([{ value: stored }]) },
  };
  Object.assign(qb, {
    andWhere: (sql: string, values?: Record<string, unknown>) => {
      wheres.push(sql);
      Object.assign(parameters, values ?? {});
      return qb;
    },
    orderBy: (sql: string, direction: string) => {
      orders.push([sql, direction]);
      return qb;
    },
    addOrderBy: (sql: string, direction: string) => {
      orders.push([sql, direction]);
      return qb;
    },
    limit: () => qb,
    getMany: () => Promise.resolve(rows),
  });
  return {
    qb: qb as unknown as SelectQueryBuilder<Row>,
    wheres,
    orders,
    parameters,
  };
}

const rows: Row[] = [
  { id: 'v-3', planId: 'plan-c' },
  { id: 'v-2', planId: 'plan-b' },
  { id: 'v-1', planId: 'plan-a' },
];
const OPTIONS = {
  alias: 'v',
  property: 'validFrom',
  direction: 'DESC' as const,
  limit: 2,
};

/** Owner D25 (UI review 33.1): a keyset whose ties break on another unique property than the row id, e.g. the plan id. */
describe('keysetPage with a tiebreak property (owner D25, page 33)', () => {
  it('orders by the sort column, then the tiebreak column, both in the page direction', async () => {
    const stub = builder(rows);
    await keysetPage(stub.qb, { ...OPTIONS, tiebreak: 'planId' });
    expect(stub.orders).toEqual([
      ['"v"."valid_from"', 'DESC'],
      ['"v"."plan_id"', 'DESC'],
    ]);
  });

  it('round trip: the next cursor holds the stored sort value and the tiebreak value, and seeks after them', async () => {
    const first = builder(rows);
    const page = await keysetPage(first.qb, { ...OPTIONS, tiebreak: 'planId' });
    expect(page.items.map((row) => row.planId)).toEqual(['plan-c', 'plan-b']);
    expect(CursorCodec.decode(page.nextCursor ?? '')).toEqual({
      sortValue: '2027-03-02 02:30:00.123456+00',
      id: 'plan-b',
    });

    const second = builder([rows[2]]);
    const next = await keysetPage(second.qb, {
      ...OPTIONS,
      tiebreak: 'planId',
      cursor: page.nextCursor ?? undefined,
    });
    expect(second.wheres).toEqual([
      '("v"."valid_from", "v"."plan_id") < (CAST(:keysetAt AS timestamptz), :keysetId)',
    ]);
    expect(second.parameters).toEqual({
      keysetAt: '2027-03-02 02:30:00.123456+00',
      keysetId: 'plan-b',
    });
    expect(next.nextCursor).toBeNull();
  });

  it('without a tiebreak the row id breaks ties, as before', async () => {
    const stub = builder(rows);
    const page = await keysetPage(stub.qb, OPTIONS);
    expect(stub.orders[1]).toEqual(['"v"."id"', 'DESC']);
    expect(CursorCodec.decode(page.nextCursor ?? '').id).toBe('v-2');
  });

  it('an unknown tiebreak property fails loudly', async () => {
    await expect(
      keysetPage(builder(rows).qb, { ...OPTIONS, tiebreak: 'nothing' }),
    ).rejects.toThrow('keysetPage: unknown property nothing');
  });
});
