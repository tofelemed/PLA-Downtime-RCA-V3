import { A, B, HOUR } from './support/actuals-world';
import { AccountingWorld, plus } from './support/accounting-world';
import { insertCadenceRows, tenantUser } from './support/cadence-world';

const POLICY = {
  lossBasis: 'declared',
  targetSource: 'declared',
  stopsCrossCheck: true,
  identityTolerance: 0,
};

interface UnitBlock {
  unit: {
    unitId: string;
    lossBasis: string;
    grain: string;
    cadenceRowId: string | null;
  } | null;
  anyDeclared: boolean;
}

/**
 * P4 4.2b (D-P4-2, F07): a plant-wide declared policy makes a unit declared only where its PLA cadence row applies.
 * A2 has a row: its periods run the declared ledger; A1 (no row) keeps the computed ledger, so its stop still produces
 * a loss line. Each run records the basis it was calculated with. Test data only.
 */
describe('declared basis per unit from the PLA cadence (4.2b)', () => {
  const env = new AccountingWorld();
  let declaredPeriod = '';
  let computedPeriod = '';
  let stopId = '';
  let lossId = '';

  const runBasis = async (periodId: string) =>
    (
      await env.rows<{ loss_basis: string | null }>(
        `SELECT c.loss_basis FROM accounting_revisions r JOIN calculation_runs c ON c.id = r.current_run_id
          WHERE r.period_id = $1 ORDER BY r.revision DESC LIMIT 1`,
        [periodId],
      )
    )[0];

  beforeAll(async () => {
    await env.start();
    const { unitA1, unitA2 } = env.world;
    await env.approvedPlan(unitA1);
    await env.approvedPlan(unitA2);
    await env.materialize([unitA1, unitA2]);
    declaredPeriod = await env.periodId(unitA2, A);
    computedPeriod = await env.periodId(unitA1, A);
    await env.rows(
      `UPDATE reason_codes SET default_oee_component = 'availability' WHERE id = $1`,
      [env.world.reasonR1],
    );
    await env.rows(
      `INSERT INTO accounting_policies (tenant_id, row_version, policy_kind, unit_id, scope_key, version, body,
              effective_from, approved_at)
       VALUES ($1, 1, 'loss_accounting', NULL, 'tenant', 2, $2::jsonb, '2026-01-01T00:00:00Z', now())`,
      [env.world.tenantA, JSON.stringify(POLICY)],
    );
    await insertCadenceRows(env, unitA2, [
      { fromDate: '2027-03-01', grain: 'shift' },
    ]);
    await env.outputEvent(unitA1, A, B, '300');
    await env.outputEvent(unitA2, A, B, '300');
    stopId = await env.lossEvent(unitA1, plus(A, HOUR), 1, {
      reasonCodeId: env.world.reasonR1,
    });
    const created = await env
      .post('production-events', {
        unitId: unitA2,
        startTime: A,
        endTime: B,
        physicalType: 'production_loss',
        reasonCodeId: env.world.reasonR1,
        declaredFigures: {
          planned: 120,
          actual: 112.5,
          shortfall: 7.5,
          uom: 't',
          sourceStatus: 'CONFIRMED',
        },
      })
      .expect(201);
    lossId = (created.body as { id: string }).id;
    await env.settle();
  });
  afterAll(() => env.stop());

  it('the unit with a cadence row runs declared, the other runs computed; each run records its basis', async () => {
    const declared = await env.accounting(declaredPeriod);
    expect(declared.data.totals.map((t) => t.ledger)).toEqual(['plan']);
    const lines = declared.data.lines.filter((l) => l.kind !== 'residual');
    expect(lines).toMatchObject([{ basis: 'declared', causeEventId: lossId }]);
    const computed = await env.accounting(computedPeriod);
    expect(computed.data.run).toMatchObject({ status: 'validated' });
    const stopLines = computed.data.lines.filter(
      (l) => l.causeEventId === stopId,
    );
    expect(stopLines.length).toBeGreaterThan(0);
    expect(stopLines.every((l) => l.basis !== 'declared')).toBe(true);
    expect(await runBasis(declaredPeriod)).toEqual({ loss_basis: 'declared' });
    expect(await runBasis(computedPeriod)).toEqual({ loss_basis: 'computed' });
  });

  it('the declared run names the cadence row it applied in its policy versions', async () => {
    const [row] = await env.rows<{ refs: Array<{ kind: string }> }>(
      `SELECT c.policy_versions AS refs FROM accounting_revisions r JOIN calculation_runs c ON c.id = r.current_run_id
        WHERE r.period_id = $1 ORDER BY r.revision DESC LIMIT 1`,
      [declaredPeriod],
    );
    expect(row.refs.map((ref) => ref.kind)).toContain('unit_period_grain');
  });

  it('the period summaries carry the basis of each period run and the shift grain', async () => {
    const { unitA1, unitA2 } = env.world;
    const window = `from=${encodeURIComponent(A)}&to=${encodeURIComponent(B)}`;
    const response = await env
      .get(`period-summaries?unitIds=${unitA1}&unitIds=${unitA2}&${window}`)
      .expect(200);
    const items = (
      response.body as {
        items: Array<{
          periodId: string;
          lossBasis: string | null;
          isDayGrain: boolean;
        }>;
      }
    ).items;
    const byId = new Map(items.map((i) => [i.periodId, i]));
    expect(byId.get(declaredPeriod)).toMatchObject({
      lossBasis: 'declared',
      isDayGrain: false,
    });
    expect(byId.get(computedPeriod)).toMatchObject({
      lossBasis: 'computed',
      isDayGrain: false,
    });
  });

  it('GET loss-accounting reads the unit block on a date and anyDeclared (A31)', async () => {
    const { unitA1, unitA2 } = env.world;
    const on = (query: string) =>
      env.get(`loss-accounting?${query}`).expect(200);
    const a1 = (await on(`unitId=${unitA1}&date=2027-03-01`)).body as UnitBlock;
    expect(a1.unit).toMatchObject({
      unitId: unitA1,
      lossBasis: 'computed',
      grain: 'shift',
      cadenceRowId: null,
    });
    const a2 = (await on(`unitId=${unitA2}&date=2027-03-01`)).body as UnitBlock;
    expect(a2.unit).toMatchObject({ lossBasis: 'declared', grain: 'shift' });
    expect(a2.unit?.cadenceRowId).toEqual(expect.any(String));
    expect((await on('date=2027-03-01')).body).toMatchObject({
      unit: null,
      anyDeclared: true,
    });
    expect((await on('date=2027-02-15')).body).toMatchObject({
      anyDeclared: false,
    });
  });

  it('a plant without a published calendar reads unit null, not 422 (A16)', async () => {
    await env.rows(
      `INSERT INTO accounting_policies (tenant_id, row_version, policy_kind, unit_id, scope_key, version, body,
              effective_from, approved_at)
       VALUES ($1, 1, 'loss_accounting', NULL, 'tenant',
               coalesce((SELECT max(version) FROM accounting_policies
                          WHERE tenant_id = $1 AND policy_kind = 'loss_accounting' AND scope_key = 'tenant'), 0) + 1,
               $2::jsonb, '2026-01-01T00:00:00Z', now())`,
      [env.world.tenantB, JSON.stringify(POLICY)],
    );
    const res = await env
      .get(`loss-accounting?unitId=${env.world.unitB1}`, env.adminB)
      .expect(200);
    expect(res.body).toMatchObject({ unit: null, anyDeclared: false });
  });

  it('making a unit with a day row computed is 422 DAY_CADENCE_IN_FORCE', async () => {
    const { unitA2 } = env.world;
    await insertCadenceRows(env, unitA2, [
      { fromDate: '2027-03-10', grain: 'day' },
    ]);
    const draft = await env
      .post('loss-accounting/versions', {
        unitId: unitA2,
        lossBasis: 'computed',
      })
      .expect(201);
    const approver = await tenantUser(env, 'manager_approver');
    const res = await env
      .post(
        `loss-accounting/versions/${(draft.body as { id: string }).id}/approve`,
        {},
        approver,
      )
      .expect(422);
    expect(res.body).toMatchObject({
      code: 'DAY_CADENCE_IN_FORCE',
      details: { unitIds: [unitA2] },
    });
  });
});
