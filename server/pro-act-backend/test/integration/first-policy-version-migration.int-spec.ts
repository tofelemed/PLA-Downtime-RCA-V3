import { randomUUID } from 'crypto';
import { IntegrationHarness } from './harness';

const NAME = 'FirstPolicyVersionsFromPlantStart1795920000000';
const EPOCH = '1970-01-01T00:00:00.000Z';

interface Version {
  kind: string;
  version?: number;
  unitId?: string | null;
  from: string;
  to?: string;
  approved?: boolean;
  typed?: boolean;
}

/**
 * Owner rule of 11 Dec 2026 for existing plants: the earliest approved version per tenant and kind applies from the
 * plant's beginning. It only fills time that had no version: no instant that resolved to a version resolves to another
 * one, and `down` puts every start back. Test data only.
 */
describe('FirstPolicyVersionsFromPlantStart: first approved versions apply from the beginning', () => {
  const harness = new IntegrationHarness();
  const org = randomUUID();
  const plant = randomUUID();
  const bare = randomUUID();
  const unit = randomUUID();
  const other = randomUUID();
  const ids = new Map<string, string>();

  const rows = <T>(sql: string, params: unknown[] = []): Promise<T[]> =>
    harness.dataSource.query<T[]>(sql, params);

  const executed = async (): Promise<boolean> =>
    (
      await rows<{ n: number }>(
        `SELECT count(*)::int AS n FROM migrations WHERE name = $1`,
        [NAME],
      )
    )[0].n > 0;

  const undo = async () => {
    while (await executed()) {
      await harness.dataSource.undoLastMigration({ transaction: 'all' });
    }
  };

  async function version(name: string, tenantId: string, v: Version) {
    const [row] = await rows<{ id: string }>(
      `INSERT INTO accounting_policies (tenant_id, row_version, policy_kind, unit_id, scope_key, version, body,
              effective_from, effective_to, approved_at, requested_effective_from, backdate_reason)
       VALUES ($1, 1, $2::accounting_policy_kind, $3, $4, $5, '{}', $6::timestamptz, $7, $8, $9, $10) RETURNING id`,
      [
        tenantId,
        v.kind,
        v.unitId ?? null,
        v.unitId ?? 'tenant',
        v.version ?? 1,
        v.from,
        v.to ?? null,
        v.approved === false ? null : v.from,
        v.typed ? v.from : null,
        v.typed ? 'typed' : null,
      ],
    );
    ids.set(name, row.id);
  }

  const start = async (name: string): Promise<string> =>
    (
      await rows<{ effective_from: Date }>(
        `SELECT effective_from FROM accounting_policies WHERE id = $1`,
        [ids.get(name)],
      )
    )[0].effective_from.toISOString();

  /** The version every tenant, unit and kind resolves to at each instant (`policyBodiesInForce`'s rule). */
  const resolution = async (): Promise<Map<string, string | null>> => {
    const found = await rows<{ key: string; id: string | null }>(
      `SELECT concat_ws('|', t.id, u.id, k.kind, at.at) AS key, p.id
         FROM unnest($1::uuid[]) AS t(id) CROSS JOIN unnest($2::uuid[]) AS u(id)
         CROSS JOIN (SELECT DISTINCT policy_kind AS kind FROM accounting_policies) k
         CROSS JOIN generate_series('2026-11-01T00:00:00Z'::timestamptz, '2026-12-20T00:00:00Z', '6 hours') AS at(at)
         LEFT JOIN LATERAL (
           SELECT a.id FROM accounting_policies a
            WHERE a.tenant_id = t.id AND a.policy_kind = k.kind AND (a.unit_id = u.id OR a.unit_id IS NULL)
              AND a.effective_from <= at.at AND (a.effective_to IS NULL OR a.effective_to > at.at)
              AND a.approved_at IS NOT NULL
            ORDER BY a.unit_id IS NULL, a.version DESC LIMIT 1) p ON true`,
      [
        [plant, bare],
        [unit, other],
      ],
    );
    return new Map(found.map((r) => [r.key, r.id]));
  };

  beforeAll(async () => {
    await harness.start();
    await undo();
    await rows(
      `INSERT INTO organizations (id, code, name, is_active) VALUES ($1, $2, 'Org', true)`,
      [org, `ORG-${org.slice(0, 8)}`],
    );
    for (const id of [plant, bare]) {
      await rows(
        `INSERT INTO tenants (id, code, name, organization_id, is_active, timezone, week_start, weekend_days) VALUES ($1, $2, $2, $3, true, 'Asia/Tehran', 'saturday', '{4,5}')`,
        [id, `P-${id.slice(0, 8)}`, org],
      );
    }
    for (const id of [unit, other]) {
      await rows(
        `INSERT INTO units (id, code, name, tenant_id, organization_id) VALUES ($1, $2, 'Unit', $3, $4)`,
        [id, `U-${id.slice(0, 8)}`, plant, org],
      );
    }
    // plant PP's shape: a rule approved on 10 Dec, replaced on 11 Dec
    await version('oee1', plant, {
      kind: 'oee_policy',
      from: '2026-12-10T07:21:55.486Z',
      to: '2026-12-11T08:32:55.272Z',
    });
    await version('oee2', plant, {
      kind: 'oee_policy',
      version: 2,
      from: '2026-12-11T08:32:55.272Z',
    });
    await version('oeeUnit', plant, {
      kind: 'oee_policy',
      unitId: unit,
      from: '2026-12-05T00:00:00Z',
    });
    // the unit's own version came before the plant's: it stays, the plant's fills the time
    await version('tolUnit', plant, {
      kind: 'reconciliation_tolerance',
      unitId: unit,
      from: '2026-12-01T00:00:00Z',
    });
    await version('tolPlant', plant, {
      kind: 'reconciliation_tolerance',
      from: '2026-12-08T00:00:00Z',
    });
    await version('lossDraft', plant, {
      kind: 'loss_accounting',
      from: '2026-12-01T00:00:00Z',
      approved: false,
    });
    await version('loss', plant, {
      kind: 'loss_accounting',
      version: 2,
      from: '2026-12-09T00:00:00Z',
    });
    await version('money', plant, {
      kind: 'valuation_basis',
      from: '2026-12-10T00:00:00Z',
    });
    await version('typed', plant, {
      kind: 'coverage_gate',
      from: '2026-11-20T00:00:00Z',
      typed: true,
    });
    await version('epoch', plant, { kind: 'month_close', from: EPOCH });
    // a plant whose only version of the kind is a unit's own
    await version('onlyUnit', bare, {
      kind: 'oee_policy',
      unitId: unit,
      from: '2026-12-07T00:00:00Z',
    });
  });
  afterAll(() => harness.stop());

  it('moves the first approved version only, keeps every resolved version, and down restores the starts', async () => {
    const before = await resolution();
    await harness.runMigrations();

    expect(await start('oee1')).toBe(EPOCH);
    expect(await start('tolPlant')).toBe(EPOCH);
    expect(await start('loss')).toBe(EPOCH);
    expect(await start('onlyUnit')).toBe(EPOCH);
    // later versions, a unit's own beside the plant's, drafts, money and typed dates stay
    expect(await start('oee2')).toBe('2026-12-11T08:32:55.272Z');
    expect(await start('oeeUnit')).toBe('2026-12-05T00:00:00.000Z');
    expect(await start('tolUnit')).toBe('2026-12-01T00:00:00.000Z');
    expect(await start('lossDraft')).toBe('2026-12-01T00:00:00.000Z');
    expect(await start('money')).toBe('2026-12-10T00:00:00.000Z');
    expect(await start('typed')).toBe('2026-11-20T00:00:00.000Z');

    const after = await resolution();
    let filled = 0;
    for (const [key, id] of before) {
      if (id === null) filled += after.get(key) === null ? 0 : 1;
      else expect([key, after.get(key)]).toEqual([key, id]);
    }
    expect(filled).toBeGreaterThan(0);

    const [history] = await rows<{ service: string; detail: object }>(
      `SELECT service, detail FROM audit_log WHERE entity_id = $1 AND action = 'policy.first_version_start'`,
      [ids.get('oee1')],
    );
    expect(history.service).toBe('migration');

    await undo();
    expect(await resolution()).toEqual(before);
    expect(await start('oee1')).toBe('2026-12-10T07:21:55.486Z');
    expect(await start('onlyUnit')).toBe('2026-12-07T00:00:00.000Z');
    await harness.runMigrations();
    expect(await start('oee1')).toBe(EPOCH);
  });

  it('down leaves a version at the beginning when a later one was backdated to before its former start', async () => {
    const early = '2026-12-05T00:00:00.000Z';
    await rows(
      `UPDATE accounting_policies SET effective_to = $2 WHERE id = $1`,
      [ids.get('loss'), early],
    );
    await undo();
    expect(await start('loss')).toBe(EPOCH);
    expect(await start('oee1')).toBe('2026-12-10T07:21:55.486Z');
    await harness.runMigrations();
  });
});
