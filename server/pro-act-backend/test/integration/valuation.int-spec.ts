import { domainEventViolations } from '../../src/common/domain-events/domain-event-validator';
import { VALUATION_ENGINE_VERSION } from '../../src/domain/valuation/valuation.types';
import { ExportWorld } from './support/export-world';
import {
  AccountingWithValuation,
  amountOf as amount,
  ValuationWorld,
  viewOf as view,
} from './support/valuation-world';

/** A version 4 policy request (owner decision 9: USD only, no FX field); it starts after the 2027 test days. */
const V4_INPUT = {
  defaultBasis: 'contribution_margin',
  timeBasisRule: 'exclusive',
  reportingCurrencies: ['USD'],
  demandRule: 'demand_constrained_only',
  defaultQualityDisposition: 'downgrade',
  manualLineHours: false,
  effectiveFrom: '2028-01-01T00:00:00Z',
};

/**
 * Plan 2.6 valuation on real Postgres (VAL01–VAL03; USD only, owner decision 9): valuation runs inside the
 * calculation run from a frozen context (policy and rate versions), nothing values before the policy is approved,
 * a missing price keeps the quantity with a null amount (T38), every value is one USD amount that names no FX
 * rate (T45; the FX API is gone, Task 2.4a), views stay separate (VAL02), approved figures carry their valuation into the
 * snapshot, PeriodApproved and the export, and a later revaluation of an approved period opens a change proposal.
 * Authorization: tenant-wide writes need a tenant-wide grant, foreign body ids 422, path ids 404. Test data only.
 */
describe('valuation (plan 2.6)', () => {
  const env = new ValuationWorld();
  let reason = '';
  let impact = '';
  let profileId = '';
  let unitUser = '';
  let costRateId = '';

  const accounting = () => env.valued();
  const recompute = () => env.recomputeA1();
  const stopLine = (body: AccountingWithValuation) => env.stopLine(body);
  const total = (body: AccountingWithValuation, name: string, ccy: string) =>
    env.total(body, name, ccy);
  const valuationRate = (body: Record<string, unknown>) =>
    env.valuationRate(body);

  beforeAll(async () => {
    await env.start();
    reason = env.reasonId;
    impact = env.impactId;
    unitUser = env.unitUserToken;
    profileId = env.profileId;
  });
  afterAll(() => env.stop());

  it('GET valuation-policies on a plant without one returns [] and inserts nothing (6.3b, C04)', async () => {
    const count = async () =>
      (
        await env.rows<{ n: number }>(
          `SELECT count(*)::int AS n FROM accounting_policies WHERE tenant_id = $1 AND policy_kind = 'valuation_basis'`,
          [env.world.tenantB],
        )
      )[0].n;
    // tenant B as a plant that never had one (the world gives every plant the creation draft)
    await env.rows(
      `DELETE FROM accounting_policies WHERE tenant_id = $1 AND policy_kind = 'valuation_basis'`,
      [env.world.tenantB],
    );
    const list = await env
      .get('valuation-policies', env.financeApproverB)
      .expect(200);
    expect((list.body as { items: unknown[] }).items).toEqual([]);
    expect(await count()).toBe(0);
  });

  it('before finance approval every line is unvalued (policy_unapproved) and the run records the policy version', async () => {
    const body = await accounting();
    expect(body.data.run.policyVersions).toContainEqual(
      expect.objectContaining({ kind: 'valuation_basis', version: 1 }),
    );
    const margin = view(stopLine(body), 'contribution_margin');
    expect(margin).toMatchObject({
      status: 'unvalued',
      reason: 'policy_unapproved',
    });
    expect(margin.amounts.map((a) => [a.currency, a.amount])).toEqual([
      ['USD', null],
    ]);
    expect(total(body, 'contribution_margin', 'USD')).toMatchObject({
      amount: null,
      status: 'unvalued',
      unvaluedQuantity: '100',
    });
  });

  it('valuation rates are entered in the reporting currency only (USD)', async () => {
    // the DTO refuses EUR first (v2: 422 VALIDATION_FAILED); the service's CURRENCY_NOT_REPORTED stays a defensive check
    const rate = { profileId, basis: 'contribution_margin', value: '10' };
    const response = await env
      .post(
        'valuation-rates',
        { ...rate, currency: 'EUR', effectiveFrom: '2027-03-01T00:00:00Z' },
        env.finance,
      )
      .expect(422);
    expect(response.body).toMatchObject({
      code: 'VALIDATION_FAILED',
      fieldErrors: [{ field: 'currency', message: 'currency must be USD' }],
    });
  });

  it('policy writes: tenant-wide grant (403 for a unit-limited user), foreign ids 404 / 422, author ≠ approver', async () => {
    const list = await env.get('valuation-policies').expect(200);
    const [seeded] = (
      list.body as {
        items: Array<{ id: string; reportingCurrencies: string[] }>;
      }
    ).items;
    expect(seeded.reportingCurrencies).toEqual(['USD']);
    const limited = await env
      .post(`valuation-policies/${seeded.id}/approve`, {}, unitUser)
      .expect(403);
    expect((limited.body as { code: string }).code).toBe(
      'TENANT_SCOPE_REQUIRED',
    );
    await env
      .post(`valuation-policies/${seeded.id}/approve`, {}, env.financeApproverB)
      .expect(404);
    await env.get(`valuation-policies/${seeded.id}`, env.adminB).expect(404);
    const manager = await env
      .post(`valuation-policies/${seeded.id}/approve`, {}, env.approver)
      .expect(403);
    expect((manager.body as { code: string }).code).toBe('FORBIDDEN_ROLE');
    await env
      .post(`valuation-policies/${seeded.id}/approve`, {}, env.financeApprover)
      .expect(200);
    await env
      .post(`valuation-policies/${seeded.id}/approve`, {}, env.financeApprover)
      .expect(409);
    const content = {
      defaultBasis: 'contribution_margin',
      timeBasisRule: 'independent_components',
      reportingCurrencies: ['USD'],
      effectiveFrom: '2020-01-01T00:00:00Z',
      backdateReason: 'test plant valued from its first test day',
    };
    const [foreignCode] = await env.rows<{ id: string }>(
      `INSERT INTO impact_codes (code, name, tenant_id, is_active) VALUES ('IMP-B-VAL', 'B', $1, true) RETURNING id`,
      [env.world.tenantB],
    );
    const foreign = await env
      .post(
        'valuation-policies',
        { ...content, independentImpactCodeIds: [foreignCode.id] },
        env.finance,
      )
      .expect(422);
    expect((foreign.body as { code: string }).code).toBe('INVALID_REFERENCE');
    await env.post('valuation-policies', content, unitUser).expect(403);
    await env.post('valuation-policies', content, env.admin).expect(403);
    const created = await env
      .post(
        'valuation-policies',
        { ...content, independentImpactCodeIds: [impact] },
        env.financeDual,
      )
      .expect(201);
    const id = (created.body as { id: string; version: number }).id;
    expect((created.body as { version: number }).version).toBe(2);
    const self = await env
      .post(`valuation-policies/${id}/approve`, {}, env.financeDual)
      .expect(403);
    expect((self.body as { code: string }).code).toBe('SEPARATION_OF_DUTIES');
    await env
      .post(`valuation-policies/${id}/approve`, {}, env.financeApprover)
      .expect(200);
    // UI review 55.1: one version in force per plant, and the older one is valid until the newer one starts
    const standing = await env.get('valuation-policies').expect(200);
    const byVersion = new Map(
      (
        standing.body as {
          items: Array<{ version: number; inForce: boolean }>;
        }
      ).items.map((p) => [p.version, p]),
    );
    expect(byVersion.get(2)).toMatchObject({ inForce: true, validUntil: null });
    expect(byVersion.get(1)).toMatchObject({
      inForce: false,
      validUntil: '2020-01-01T00:00:00.000Z',
      effectiveTo: null,
    });
  });

  it('a policy with ["USD","IRR"] or an FX field is refused by the DTO (v2: 422 VALIDATION_FAILED); ["USD"] creates an unapproved USD version', async () => {
    const policies = 'valuation-policies';
    const irr = { ...V4_INPUT, reportingCurrencies: ['USD', 'IRR'] };
    const fx = { ...V4_INPUT, fxPolicy: 'snapshot' };
    for (const body of [irr, fx]) {
      const refused = await env.post(policies, body, env.finance).expect(422);
      expect((refused.body as { code: string }).code).toBe('VALIDATION_FAILED');
    }
    const res = await env.post(policies, V4_INPUT, env.finance).expect(201);
    const created = res.body as { body: Record<string, unknown> };
    expect(created).toMatchObject({
      approved: false,
      reportingCurrencies: ['USD'],
    });
    const keys = Object.keys(created.body);
    expect(keys.filter((k) => /^fx|^currency$/.test(k))).toEqual([]);
  });

  it('T38: an approved policy without a margin keeps the quantity, amount null, unvalued rate_missing', async () => {
    const body = await recompute();
    expect(body.data.run.policyVersions).toContainEqual(
      expect.objectContaining({ kind: 'valuation_basis', version: 2 }),
    );
    const line = stopLine(body);
    expect(line.quantity).toBe('100');
    expect(view(line, 'contribution_margin')).toMatchObject({
      status: 'unvalued',
      reason: 'rate_missing',
    });
    expect(total(body, 'contribution_margin', 'USD')).toMatchObject({
      amount: null,
      status: 'unvalued',
      unvaluedQuantity: '100',
      reasons: ['rate_missing'],
    });
  });

  it('T45: a USD margin and a USD cost per hour: one USD amount per view, views never summed', async () => {
    await valuationRate({
      profileId,
      basis: 'contribution_margin',
      value: '2',
      currency: 'USD',
    });
    costRateId = await valuationRate({
      impactCodeId: impact,
      basis: 'cost_per_hour',
      value: '120',
      currency: 'USD',
    });
    const body = await recompute();
    const line = stopLine(body);
    // valuation 2.9.0+ freezes no FX: no rates, no rule, fxPolicy 'none' (owner decision 9)
    expect(line.valuation?.engineVersion).toBe(VALUATION_ENGINE_VERSION);
    const [run] = await env.rows<{ ctx: { policy: object } }>(
      `SELECT valuation_context AS ctx FROM calculation_runs WHERE id = $1`,
      [body.data.run.id],
    );
    expect(run.ctx).toMatchObject({
      engineVersion: VALUATION_ENGINE_VERSION,
      policy: { currencies: ['USD'], fxPolicy: 'none' },
    });
    expect(
      Object.keys(run.ctx).concat(Object.keys(run.ctx.policy)),
    ).not.toContain('fx');
    const usd = (name: string) =>
      view(line, name).amounts.map((a) => [a.currency, a.amount]);
    expect(usd('contribution_margin')).toEqual([['USD', '200']]);
    expect(usd('cost_per_hour')).toEqual([['USD', '120']]);
    expect(total(body, 'contribution_margin', 'USD')).toMatchObject({
      amount: '200',
      status: 'valued',
    });
    // 8.2a: no FX field on a line amount or a total
    expect(
      Object.keys(amount(view(line, 'contribution_margin'), 'USD')).sort(),
    ).toEqual(['amount', 'currency', 'reason']);
    const independent = total(body, 'independent_components', 'USD');
    expect(independent).toMatchObject({ amount: '320' });
    expect(JSON.stringify(independent)).not.toMatch(
      /fxRateIds|fxMissingLines|nativeAmount/,
    );
  });

  it('GET /reports/loss-value sums stored totals per view and currency; unit-limited callers stay in scope', async () => {
    const window = 'from=2027-03-01T00:00:00Z&to=2027-03-02T00:00:00Z';
    const response = await env
      .get(
        `reports/loss-value?${window}&metric=margin&ledger=capacity&groupBy=unit`,
      )
      .expect(200);
    const report = response.body as {
      data: {
        view: string;
        total: {
          currencies: Array<{ currency: string; amount: string | null }>;
        };
      };
      policyVersion: string | null;
    };
    expect(report.data.view).toBe('contribution_margin');
    expect(report.data.total.currencies).toEqual([
      expect.objectContaining({ currency: 'USD', amount: '200' }),
    ]);
    expect(report.policyVersion).toContain('valuation_basis@2');
    const operational = await env
      .get(
        `reports/loss-value?${window}&metric=operational_cost&ledger=capacity`,
      )
      .expect(200);
    const opTotal = (operational.body as typeof report).data.total.currencies;
    expect(opTotal.find((c) => c.currency === 'USD')?.amount).toBe('120');
    const other = await env
      .get(`reports/loss-value?${window}&unitIds=${env.world.unitA2}`, unitUser)
      .expect(422);
    expect((other.body as { code: string }).code).toBe('INVALID_REFERENCE');
  });

  it('approval carries the reconciled valuation into the snapshot, PeriodApproved and the export (USD)', async () => {
    const approved = await env.approvePeriod(env.periodA1, reason);
    const [snapshot] = await env.rows<{
      content: {
        reviewed: {
          valuation: {
            slices: Array<{
              view: string;
              currency: string;
              amount: string | null;
            }>;
          };
        };
      };
    }>(`SELECT content FROM approval_snapshots WHERE revision_id = $1`, [
      approved.revision.id,
    ]);
    const sliceTotals = snapshot.content.reviewed.valuation.slices.filter(
      (s) => s.view === 'contribution_margin',
    );
    expect(sliceTotals.map((s) => [s.currency, s.amount])).toEqual([
      ['USD', '300'],
    ]);
    const reported = await env
      .get(
        `reports/loss-value?from=2027-03-01T00:00:00Z&to=2027-03-02T00:00:00Z&metric=margin&ledger=plan&unitIds=${env.world.unitA1}`,
      )
      .expect(200);
    const totals = (
      reported.body as {
        data: {
          total: {
            currencies: Array<{ currency: string; amount: string | null }>;
          };
        };
      }
    ).data.total.currencies;
    expect(totals.map((c) => [c.currency, c.amount])).toEqual([['USD', '300']]);
    const [message] = await env.rows<{ payload: Record<string, unknown> }>(
      `SELECT payload FROM outbox WHERE aggregate_id = $1 AND type = 'PeriodApproved'`,
      [env.periodA1],
    );
    expect(domainEventViolations('PeriodApproved', message.payload)).toBeNull();
    expect(message.payload.valuation).toMatchObject({
      status: 'valued',
      currency: null,
      defaultView: 'contribution_margin',
      currencies: ['USD'],
      policyVersion: { version: 2 },
    });
    const jobId = await env.exportDay();
    await env.runExports();
    const [row] = ExportWorld.records((await env.download(jobId)).text).filter(
      (r) => r.period_id === env.periodA1,
    );
    // P2 2.7: one USD value column (decision 11), no currency pairs
    expect(row).toMatchObject({
      valuation_view: 'contribution_margin',
      value_usd: '300.00',
      valuation_status: 'valued',
    });
    expect(row).not.toHaveProperty('value_1');
  });

  it('revaluing an approved period opens a change proposal; the approved revision and snapshot are untouched', async () => {
    const approved = await env.view(env.periodA1, env.admin, '?view=approved');
    const [before] = await env.rows<{ content_hash: string }>(
      `SELECT content_hash FROM approval_snapshots WHERE revision_id = $1`,
      [approved.revision.id],
    );
    // a valuation input changes after approval: the approved cost per hour is retired
    await env
      .post(`valuation-rates/${costRateId}/retire`, {}, env.financeApprover)
      .expect(200);
    await env
      .post(`production-periods/${env.periodA1}/recompute`, {})
      .expect(202);
    await env.runActuals();
    const after = await env.view(env.periodA1, env.admin, '?view=approved');
    expect(after.contentHash).toBe(approved.contentHash);
    const [snapshot] = await env.rows<{ content_hash: string }>(
      `SELECT content_hash FROM approval_snapshots WHERE revision_id = $1`,
      [approved.revision.id],
    );
    expect(snapshot).toEqual(before);
    const proposals = await env.rows<{ state: string }>(
      `SELECT state::text FROM period_change_proposals WHERE period_id = $1`,
      [env.periodA1],
    );
    expect(proposals.map((p) => p.state)).toEqual(['open']);
  });
});
