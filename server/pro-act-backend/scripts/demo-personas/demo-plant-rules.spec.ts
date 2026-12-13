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
      expect.arrayContaining([...PLANT_POLICY_KINDS, 'loss_accounting']),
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

  it('seeds no source priority: without an approved version the built-in default applies (12 Dec 2026)', async () => {
    const kinds: unknown[] = [];
    const client = {
      query: (_sql: string, params: unknown[]) => {
        kinds.push(params[1]);
        return Promise.resolve({ rowCount: 1 });
      },
    } as unknown as Pick<Client, 'query'>;

    await ensureDemoPlantRules(client, 'plant-1');

    expect(kinds).not.toContain('source_authority');
  });
});
