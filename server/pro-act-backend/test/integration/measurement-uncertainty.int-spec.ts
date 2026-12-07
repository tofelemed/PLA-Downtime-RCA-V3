import { ACTUALS_ENGINE_VERSION } from '../../src/periods/actuals-runner.service';
import { randomUUID } from 'crypto';
import { A, ActualsWorld, SliceActualsBody } from './support/actuals-world';
import { ApiError, DAY1, DAY3 } from './support/plan-world';
import { signToken } from './support/test-app';

interface BudgetBody {
  id: string;
  state: string;
  boundary: string;
  combinedStandardUncertainty: string;
  expandedUncertainty: string;
  coverageFactor: string;
  effectiveTo: string | null;
  inForce: boolean;
}

interface ToleranceInForceBody {
  version: number | null;
  scope: string | null;
  mode: string;
  value: number;
  uncertaintyBudgetId: string | null;
  justification: {
    found: boolean;
    valueMatchesExpandedUncertainty: boolean;
  } | null;
  uom: string | null;
}

interface AdoptedBody {
  policyId: string;
  state: string;
  version: number;
  tolerance: { mode: string; value: number; uncertaintyBudgetId?: string };
  justification: {
    expandedUncertainty: string;
    valueMatchesExpandedUncertainty: boolean;
  } | null;
}

type Substituted = SliceActualsBody & {
  substitution: {
    used: { rank: number; sourceClass: string };
    replaced: { rank: number; sourceClass: string };
    reason: string;
  } | null;
};

const counter = (from: number): Array<[number, string]> =>
  Array.from({ length: 9 }, (_, i) => [i * 60, String(from + 25 * i)]);

/**
 * SME E7 and E4 on real Postgres. E7: a unit's source authority with a measurement hierarchy — the
 * calibrated totalizer has no readings in the shift, so the redundant meter at the same boundary gives
 * the 200 t with a substitution flag in the period detail; the hierarchy API checks its ranks. E4:
 * uncertainty budgets through `/v2/uncertainty-budgets` (server maths 4.24 t / 8.49 t, maker-checker by
 * the metrology / instrumentation owner, effective-dated succession) and an explicit adoption as the
 * unit's absolute tolerance by production accounting, a proposed version a second person approves (C02) — other
 * units keep the zero default.
 */
describe('measurement-source hierarchy and uncertainty budgets (SME E7, E4)', () => {
  const env = new ActualsWorld();
  let accountant = '';
  let checker = '';
  let adopter = '';
  let toleranceApprover = '';
  let integration = '';

  beforeAll(async () => {
    await env.start();
    const { unitA3 } = env.world;
    accountant = await env.unitUser(unitA3, 'production_accountant');
    checker = await env.unitUser(unitA3, 'metrology_approver');
    adopter = await env.unitUser(unitA3, 'production_accountant');
    toleranceApprover = await env.unitUser(unitA3, 'manager_approver');
    integration = await env.unitUser(unitA3, 'integration_admin');
    await env.materialize([unitA3], DAY1, DAY3);
  });
  afterAll(() => env.stop());

  const budget = (extra: Record<string, unknown> = {}) => ({
    unitId: env.world.unitA3,
    boundary: 'reactor_outlet',
    uom: 't',
    components: [
      { kind: 'meter', label: 'FT-101 totalizer', standardUncertainty: '3' },
      {
        kind: 'scale',
        label: 'packing scale',
        standardUncertainty: '3',
        sensitivity: '-1',
      },
    ],
    coverageFactor: '2',
    calibrationRef: 'CAL-FT101-2027-01; WS-22 certificate',
    reviewDueAt: '2031-01-01T00:00:00.000Z',
    effectiveFrom: '2026-01-01T00:00:00.000Z',
    ...extra,
  });
  const propose = async (
    extra: Record<string, unknown> = {},
    token = accountant,
  ) =>
    (
      await env
        .post('uncertainty-budgets', budget(extra), token)
        .set('Idempotency-Key', randomUUID())
        .expect(201)
    ).body as BudgetBody;
  const decide = (
    id: string,
    action: string,
    token: string,
    body: object = {},
  ) =>
    env
      .post(`uncertainty-budgets/${id}/${action}`, body, token)
      .set('Idempotency-Key', randomUUID());

  it('E7: the redundant meter stands in for the unavailable totalizer, flagged in the period detail', async () => {
    const { unitA3 } = env.world;
    const primary = await env.signal({
      unitId: unitA3,
      semanticType: 'counter',
      from: A,
      to: DAY3,
      isAuthority: true,
    });
    const redundant = await env.signal({
      unitId: unitA3,
      semanticType: 'counter',
      from: A,
      to: DAY3,
    });
    await env.samples(redundant, A, counter(1000));
    const key = (id: string) => `sig-${id.slice(0, 8)}`;
    await env.unitPolicy(unitA3, 'source_authority', {
      measurement: 'output',
      productId: null,
      primarySource: 'pi_counter',
      fallback: null,
      cadenceSeconds: 60,
      conflictTolerance: 0,
      overrideRole: 'integration_admin',
      measurementHierarchy: {
        boundary: 'reactor_outlet',
        conditions: ['primary_missing', 'primary_bad_quality'],
        entries: [
          {
            rank: 1,
            sourceClass: 'calibrated_primary',
            source: 'pi_counter',
            signalSourceKey: key(primary),
            boundary: 'reactor_outlet',
            boundaryAdjustment: null,
          },
          {
            rank: 2,
            sourceClass: 'redundant_measurement',
            source: 'pi_counter',
            signalSourceKey: key(redundant),
            boundary: 'reactor_outlet',
            boundaryAdjustment: null,
          },
          {
            rank: 3,
            sourceClass: 'approved_estimate',
            source: 'manual',
            signalSourceKey: null,
            boundary: 'reactor_outlet',
            boundaryAdjustment: null,
          },
        ],
      },
    });
    const detail = await env.recompute(await env.periodId(unitA3, A));
    const actuals = detail.data.slices[0].actuals as Substituted;
    expect(actuals).toMatchObject({
      gross: '200',
      coverageRatio: '1',
      qualityState: 'complete',
    });
    expect(actuals.substitution).toMatchObject({
      used: { rank: 2, sourceClass: 'redundant_measurement' },
      replaced: { rank: 1, sourceClass: 'calibrated_primary' },
      reason: 'primary_missing',
    });
    const runs = await env.rows<{ engine_version: string }>(
      `SELECT engine_version FROM actuals_runs WHERE period_id = $1 ORDER BY computed_at DESC LIMIT 1`,
      [detail.data.id],
    );
    expect(runs[0].engine_version).toBe(ACTUALS_ENGINE_VERSION);
  });

  it('E7: the hierarchy API drafts a version and refuses inconsistent ranks', async () => {
    const hierarchy = (entries: object[]) => ({
      unitId: env.world.unitA3,
      measurementHierarchy: {
        boundary: 'reactor_outlet',
        conditions: ['primary_missing'],
        entries,
      },
    });
    const top = {
      rank: 1,
      sourceClass: 'calibrated_primary',
      source: 'pi_counter',
      signalSourceKey: 'FT-101.TOT',
      boundary: 'reactor_outlet',
    };
    await env
      .post('source-authority/versions', hierarchy([top]), env.analyst)
      .set('Idempotency-Key', randomUUID())
      .expect(403);
    const refused = await env
      .post(
        'source-authority/versions',
        hierarchy([
          top,
          { ...top, rank: 2, sourceClass: 'redundant_measurement' },
        ]),
        integration,
      )
      .set('Idempotency-Key', randomUUID())
      .expect(422);
    expect((refused.body as ApiError).code).toBe('INVALID_POLICY');
    const written = await env
      .post(
        'source-authority/versions',
        hierarchy([
          top,
          {
            ...top,
            rank: 2,
            sourceClass: 'redundant_measurement',
            signalSourceKey: 'FT-102.TOT',
          },
        ]),
        integration,
      )
      .set('Idempotency-Key', randomUUID())
      .expect(201);
    expect(written.body).toMatchObject({
      unitId: env.world.unitA3,
      state: 'proposed',
      inForce: false,
      policy: {
        primarySource: 'pi_counter',
        measurementHierarchy: { boundary: 'reactor_outlet' },
      },
    });
  });

  it('E4: the server computes 4.24 t combined and 8.49 t expanded; preview stores nothing', async () => {
    const preview = await env
      .post(
        'uncertainty-budgets/preview',
        { components: budget().components, coverageFactor: '2' },
        accountant,
      )
      .expect(200);
    expect(preview.body).toMatchObject({
      combinedStandardUncertainty: '4.24264069',
      expandedUncertainty: '8.48528137',
    });
    const bad = await env
      .post(
        'uncertainty-budgets/preview',
        {
          components: budget().components,
          correlations: [{ a: 0, b: 1, coefficient: '1.5' }],
        },
        accountant,
      )
      .expect(422);
    expect((bad.body as ApiError).code).toBe('INVALID_BUDGET');
    const range = await env
      .post(
        'uncertainty-budgets',
        budget({ reviewDueAt: '2025-01-01T00:00:00.000Z' }),
        accountant,
      )
      .set('Idempotency-Key', randomUUID())
      .expect(422);
    expect((range.body as ApiError).code).toBe('INVALID_RANGE');
  });

  it('E4: maker-checker by the metrology owner, then an explicit adoption as the absolute tolerance, approved by a second person', async () => {
    const proposed = await propose();
    expect(proposed).toMatchObject({
      state: 'proposed',
      expandedUncertainty: '8.48528137',
      inForce: false,
    });
    const role = await decide(proposed.id, 'approve', env.admin).expect(403);
    expect((role.body as ApiError).code).toBe('FORBIDDEN_ROLE');
    const accounting = await decide(proposed.id, 'approve', adopter).expect(
      403,
    );
    expect((accounting.body as ApiError).code).toBe('FORBIDDEN_ROLE');
    const ownDraft = await propose({}, checker);
    const own = await decide(ownDraft.id, 'approve', checker).expect(403);
    expect((own.body as ApiError).code).toBe('SEPARATION_OF_DUTIES');
    const approved = (await decide(proposed.id, 'approve', checker).expect(200))
      .body as BudgetBody;
    expect(approved).toMatchObject({ state: 'approved', inForce: true });

    const authorAdopts = await decide(
      proposed.id,
      'adopt-as-tolerance',
      accountant,
    ).expect(403);
    expect((authorAdopts.body as ApiError).code).toBe('SEPARATION_OF_DUTIES');
    const metrologyAdopts = await decide(
      proposed.id,
      'adopt-as-tolerance',
      checker,
    ).expect(403);
    expect((metrologyAdopts.body as ApiError).code).toBe('FORBIDDEN_ROLE');
    const adoption = await decide(proposed.id, 'adopt-as-tolerance', adopter);
    if (adoption.status !== 200) throw new Error(JSON.stringify(adoption.body));
    expect(adoption.status).toBe(200);
    const adopted = adoption.body as AdoptedBody;
    expect(adopted.state).toBe('proposed');
    expect(adopted.tolerance).toMatchObject({
      mode: 'absolute',
      value: 8.48528137,
      uncertaintyBudgetId: proposed.id,
    });
    expect(adopted.justification).toMatchObject({
      expandedUncertainty: '8.48528137',
      valueMatchesExpandedUncertainty: true,
    });
    const ownAdoption = await env
      .post(`policy-versions/${adopted.policyId}/approve`, {}, adopter)
      .set('Idempotency-Key', randomUUID())
      .expect(403);
    expect((ownAdoption.body as ApiError).code).toBe('SEPARATION_OF_DUTIES');
    await env
      .post(
        `policy-versions/${adopted.policyId}/approve`,
        {},
        toleranceApprover,
      )
      .set('Idempotency-Key', randomUUID())
      .expect(200);

    const others = await env.rows<{ n: number }>(
      `SELECT count(*)::int AS n FROM accounting_policies
        WHERE tenant_id = $1 AND policy_kind = 'reconciliation_tolerance' AND body->>'mode' <> 'zero' AND unit_id IS DISTINCT FROM $2`,
      [env.world.tenantA, env.world.unitA3],
    );
    expect(others[0].n).toBe(0);
  });

  it('page 38: the tolerance in force names its version and the adopted budget; another unit keeps the plant’s; nothing is written', async () => {
    const count = async () =>
      (
        await env.rows<{ n: number }>(
          `SELECT count(*)::int AS n FROM accounting_policies WHERE tenant_id = $1`,
          [env.world.tenantA],
        )
      )[0].n;
    const before = await count();
    const read = async (unitId: string) =>
      (
        await env
          .get(`uncertainty-budgets/tolerance-in-force?unitId=${unitId}`)
          .expect(200)
      ).body as ToleranceInForceBody;
    const adopted = await read(env.world.unitA3);
    expect(adopted).toMatchObject({
      scope: 'unit',
      mode: 'absolute',
      value: 8.48528137,
      justification: { found: true, valueMatchesExpandedUncertainty: true },
    });
    expect(adopted.uncertaintyBudgetId).toEqual(expect.any(String));
    expect(adopted.version).toBeGreaterThanOrEqual(1);
    const other = await read(env.world.unitA1);
    expect(other).toMatchObject({
      mode: 'zero',
      uncertaintyBudgetId: null,
      justification: null,
    });
    expect(other.scope).toBe(other.version === null ? null : 'plant');
    await env
      .get('uncertainty-budgets/tolerance-in-force?unitId=not-a-unit')
      .expect(422);
    expect(await count()).toBe(before);
  });

  it('UI review 38.6 + 6.4c: the read names the quantity unit of the unit’s approved profiles in force; none or several read null', async () => {
    const read = async (unitId: string) =>
      (
        await env
          .get(`uncertainty-budgets/tolerance-in-force?unitId=${unitId}`)
          .expect(200)
      ).body as ToleranceInForceBody;
    const set = (id: string | undefined, assignment: string) =>
      env.rows(`UPDATE production_profiles SET ${assignment} WHERE id = $1`, [
        id,
      ]);
    const a3 = env.profiles.get(`${env.world.unitA3}:${env.products.p1}`);
    const second = env.profiles.get(`${env.world.unitA1}:${env.products.p2}`);
    expect((await read(env.world.unitA1)).uom).toBe('t');
    expect((await read(env.world.unitA3)).uom).toBe('t'); // A3's one approved profile (A3 × P1)
    await set(a3, "state = 'draft'"); // none: no approved profile of A3 in force
    await set(second, "quantity_uom = 'kg'"); // several: A1's profiles disagree
    try {
      expect((await read(env.world.unitA3)).uom).toBeNull();
      expect((await read(env.world.unitA1)).uom).toBeNull();
    } finally {
      await set(a3, "state = 'approved'");
      await set(second, "quantity_uom = 't'");
    }
  });

  it('E4: a later budget of the boundary ends the one in force; foreign tenants do not see budgets', async () => {
    const first = (
      await env
        .get(
          `uncertainty-budgets?unitId=${env.world.unitA3}&state=approved`,
          accountant,
        )
        .expect(200)
    ).body as { items: BudgetBody[] };
    const earlier = first.items[0];
    const next = await propose({
      effectiveFrom: '2026-06-01T00:00:00.000Z',
      components: [
        {
          kind: 'meter',
          label: 'FT-101 recalibrated',
          standardUncertainty: '2',
        },
      ],
    });
    await decide(next.id, 'approve', checker).expect(200);
    const ended = (
      await env.get(`uncertainty-budgets/${earlier.id}`, accountant).expect(200)
    ).body as BudgetBody;
    expect(ended).toMatchObject({
      effectiveTo: '2026-06-01T00:00:00.000Z',
      inForce: false,
    });
    const backdated = await propose({
      effectiveFrom: '2026-03-01T00:00:00.000Z',
    });
    const refused = await decide(backdated.id, 'approve', checker).expect(422);
    expect((refused.body as ApiError).code).toBe('INVALID_EFFECTIVE_FROM');
    await env.get(`uncertainty-budgets/${next.id}`, env.adminB).expect(404);
  });

  it("E4 (6.8 fix wave): a budget's author never approves the tolerance it justifies; another approver does; a SuperAdmin author may", async () => {
    const approveTolerance = (policyId: string, token: string) =>
      env
        .post(`policy-versions/${policyId}/approve`, {}, token)
        .set('Idempotency-Key', randomUUID());
    const adopt = async (budgetId: string) => {
      const adoption = await decide(budgetId, 'adopt-as-tolerance', adopter);
      if (adoption.status !== 200) {
        throw new Error(JSON.stringify(adoption.body));
      }
      return (adoption.body as AdoptedBody).policyId;
    };

    // the budget's author (production accountant, also a tolerance approver on the unit) is refused
    const authored = await propose({ boundary: 'feed_inlet' });
    await decide(authored.id, 'approve', checker).expect(200);
    const draft = await adopt(authored.id);
    const refused = await approveTolerance(draft, accountant).expect(403);
    expect((refused.body as ApiError).code).toBe('SEPARATION_OF_DUTIES');
    const [pending] = await env.rows<{ approved_at: Date | null }>(
      `SELECT approved_at FROM accounting_policies WHERE id = $1`,
      [draft],
    );
    expect(pending.approved_at).toBeNull();
    await approveTolerance(draft, toleranceApprover).expect(200);

    // a SuperAdmin who wrote the budget may sign off the tolerance it justifies (owner N3 revised)
    const superAdminId = randomUUID();
    await env.rows(
      `INSERT INTO users (id, name, email, password_hash, role, tenant_id)
       VALUES ($1, 'SuperAdmin budget author', $2, 'x', 'SuperAdmin', $3)`,
      [superAdminId, `${superAdminId}@test.local`, env.world.tenantA],
    );
    const superAdmin = signToken(env.app, {
      userId: superAdminId,
      tenantId: env.world.tenantA,
      role: 'SuperAdmin',
    });
    const own = await propose({ boundary: 'feed_inlet_2' }, superAdmin);
    await decide(own.id, 'approve', checker).expect(200);
    const second = await adopt(own.id);
    await approveTolerance(second, superAdmin).expect(200);
  });
});
