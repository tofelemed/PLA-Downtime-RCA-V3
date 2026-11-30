import { EntityManager } from 'typeorm';
import { plantTimezone } from './plant-timezone';

const KNOWN = new Set(['Asia/Tehran', 'Europe/Berlin']);

function managerWith(tenant: string | null) {
  const query = jest.fn<Promise<unknown[]>, [string, unknown[]?]>(
    (sql, params) =>
      Promise.resolve(
        sql.includes('pg_timezone_names')
          ? [{ known: KNOWN.has(params?.[0] as string) }]
          : [{ timezone: tenant }],
      ),
  );
  return { manager: { query } as unknown as EntityManager, query };
}
const zoneLookups = (query: jest.Mock) =>
  query.mock.calls.filter(([sql]) =>
    (sql as string).includes('pg_timezone_names'),
  ).length;

describe('plantTimezone (perf audit P05)', () => {
  it("uses the plant's own zone (never a site copy, Task 1.5), else UTC; only zones Postgres knows", async () => {
    const plant = managerWith('Asia/Tehran');
    expect(await plantTimezone(plant.manager, 't')).toBe('Asia/Tehran');
    expect(plant.query.mock.calls.some(([sql]) => sql.includes('sites'))).toBe(
      false,
    );
    expect(await plantTimezone(managerWith('Not/AZone').manager, 't')).toBe(
      'UTC',
    );
    expect(await plantTimezone(managerWith(null).manager, 't')).toBe('UTC');
  });

  it('asks Postgres about each zone name once per process', async () => {
    const first = managerWith('Antarctica/Troll');
    const second = managerWith('Antarctica/Troll');
    await plantTimezone(first.manager, 't');
    await plantTimezone(second.manager, 't');
    await plantTimezone(second.manager, 't');
    expect(zoneLookups(first.query) + zoneLookups(second.query)).toBe(1);
  });

  it('retries a zone whose lookup failed', async () => {
    const failing = managerWith('Pacific/Auckland');
    failing.query.mockImplementation((sql: string) =>
      sql.includes('pg_timezone_names')
        ? Promise.reject(new Error('connection lost'))
        : Promise.resolve([{ timezone: 'Pacific/Auckland' }]),
    );
    await expect(plantTimezone(failing.manager, 't')).rejects.toThrow(
      'connection lost',
    );
    const healthy = managerWith('Pacific/Auckland');
    await plantTimezone(healthy.manager, 't');
    expect(zoneLookups(healthy.query)).toBe(1);
  });
});
