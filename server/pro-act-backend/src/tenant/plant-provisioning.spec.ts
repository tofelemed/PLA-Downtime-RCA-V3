import { EntityManager } from 'typeorm';
import { VALUATION_POLICY_V4_BODY } from '../domain/valuation/valuation-policy';
import { PLANT_POLICY_SEED_NOTE } from '../policies/plant-policy-seeds';
import { provisionPlant } from './plant-provisioning';
import { Tenant } from './tenant.entity';

const PLANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const USER = '55555555-5555-4555-8555-555555555555';

function plant(timezone: string | null = 'Asia/Tehran'): Tenant {
  return {
    id: PLANT,
    name: 'Marun',
    organizationId: ORG,
    timezone,
  } as Tenant;
}

function setup() {
  const inserted: Array<Record<string, unknown>> = [];
  const queries: Array<{ sql: string; params: unknown[] }> = [];
  const builder = {
    insert: () => builder,
    values: (values: Record<string, unknown>) => {
      inserted.push(values);
      return builder;
    },
    orIgnore: () => builder,
    execute: () => Promise.resolve({}),
  };
  const sites = {
    findOne: () => Promise.resolve(null),
    findOneOrFail: () => Promise.resolve({ id: 'site-1' }),
    createQueryBuilder: () => builder,
  };
  const manager = {
    getRepository: () => sites,
    query: jest.fn((sql: string, params: unknown[]) => {
      queries.push({ sql, params });
      return Promise.resolve([]);
    }),
  } as unknown as EntityManager;
  return { manager, inserted, queries };
}

/** The kinds of the one drafts insert, in parameter order (each kind is followed by its body). */
function draftedKinds(params: unknown[]): unknown[] {
  return params.slice(4).filter((_, i) => i % 2 === 0);
}

describe('provisionPlant', () => {
  it('creates the default site and grants no role (OrgAdmin reaches its plants by organization)', async () => {
    const { manager, inserted } = setup();
    await provisionPlant(manager, plant(), USER);
    expect(inserted).toEqual([
      expect.objectContaining({
        tenantId: PLANT,
        organizationId: ORG,
        name: 'Marun',
        isDefault: true,
        createdBy: USER,
      }),
    ]);
    // the plant's first calendar version names the day start (Task 1.5); the site stores none, nor a zone (P8 8.2c)
    expect(inserted[0]).not.toHaveProperty('operationalDayStart');
    expect(inserted[0]).not.toHaveProperty('timezone');
  });

  it('drafts every plant rule and the valuation policy in one insert, unapproved, under the creator, from now (C04, N4, 6.3b)', async () => {
    const { manager, queries } = setup();
    const before = Date.now();
    await provisionPlant(manager, plant(), USER);
    expect(queries).toHaveLength(1);
    const [{ sql, params }] = queries;
    expect(sql).toMatch(/INSERT INTO "accounting_policies"/);
    expect(sql).not.toMatch(/1970-01-01/);
    expect(params.slice(0, 4)).toEqual([
      PLANT,
      expect.any(Date),
      PLANT_POLICY_SEED_NOTE,
      USER,
    ]);
    expect((params[1] as Date).getTime()).toBeGreaterThanOrEqual(before);
    expect([...draftedKinds(params)].sort()).toEqual([
      'coverage_gate',
      'loss_accounting',
      'month_close',
      'oee_policy',
      'rca_policy',
      'reconciliation_sla',
      'reconciliation_tolerance',
      'source_authority',
      'valuation_basis',
      'work_reminders',
    ]);
    // the valuation draft carries P2's version 4 body (USD only, economic view)
    const kinds = draftedKinds(params);
    const valuationBody = params[4 + kinds.indexOf('valuation_basis') * 2 + 1];
    expect(JSON.parse(valuationBody as string)).toEqual(
      VALUATION_POLICY_V4_BODY,
    );
    // approved_at is the literal NULL of every row: a draft, never in force
    expect(sql).toMatch(/\$2, NULL, \$3, \$4, \$4\)/);
  });

  it('creates the default site of a plant without a valid time zone too (the plant clock refuses it later)', async () => {
    const { manager, inserted } = setup();
    await provisionPlant(manager, plant(null), USER);
    expect(inserted[0]).toMatchObject({ name: 'Marun', isDefault: true });
  });

  it('records no creator for an identity without a user id, on the site and the drafts', async () => {
    const { manager, inserted, queries } = setup();
    await provisionPlant(manager, plant(), 'service');
    expect(inserted[0]).toMatchObject({ createdBy: null });
    expect(queries[0].params[3]).toBeNull();
  });
});
