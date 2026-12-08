import type { Client } from 'pg';
import { PLANT_POLICY_KINDS } from '../../src/policies/plant-policy-kinds';
import { ensureDemoPlantRules } from './demo-plant-rules';

describe('ensureDemoPlantRules (demo seeders, 6.3a c6)', () => {
  it('ensures an approved plant-wide version of every seeded kind, the seven plant rules included, and reports the inserted ones', async () => {
    const calls: Array<{ sql: string; params: unknown[] }> = [];
    const client = {
      query: (sql: string, params: unknown[]) => {
        calls.push({ sql, params });
        return Promise.resolve({
          rowCount: params[1] === 'oee_policy' ? 0 : 1,
        });
      },
    } as unknown as Pick<Client, 'query'>;

    const created = await ensureDemoPlantRules(client, 'plant-1');

    const kinds = calls.map((call) => call.params[1]);
    expect(kinds).toEqual(
      expect.arrayContaining([
        ...PLANT_POLICY_KINDS,
        'loss_accounting',
        'source_authority',
      ]),
    );
    expect(PLANT_POLICY_KINDS).toContain('work_reminders');
    expect(created).not.toContain('oee_policy');
    expect(created).toHaveLength(kinds.length - 1);
    for (const call of calls) {
      expect(call.params[0]).toBe('plant-1');
      expect(call.sql).toContain('"approved_at" IS NOT NULL');
      expect(call.sql).toContain('now()');
    }
  });

  it('gives the demo source priority manual output: the demo output events are people-entered (5.10 I04, 8.1a)', async () => {
    const bodies = new Map<unknown, unknown>();
    const client = {
      query: (_sql: string, params: unknown[]) => {
        bodies.set(params[1], JSON.parse(String(params[2])));
        return Promise.resolve({ rowCount: 1 });
      },
    } as unknown as Pick<Client, 'query'>;

    await ensureDemoPlantRules(client, 'plant-1');

    expect(bodies.get('source_authority')).toMatchObject({
      primarySource: 'manual',
      fallback: null,
    });
  });
});
