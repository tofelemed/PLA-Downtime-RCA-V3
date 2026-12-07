import { viewBases } from '../../src/domain/valuation/economic-view';
import { VALUATION_POLICY_V4_BODY } from '../../src/domain/valuation/valuation-policy';
import { A, ActualsWorld } from './support/actuals-world';
import { readinessKit, startWithoutPolicies } from './support/readiness-kit';

/**
 * Equipment setup readiness, the finance checks (split from equipment-readiness.int-spec.ts at 400 lines, P4 review
 * #12): margin approval of a USD margin, no exchange-rate check, and the margin check following the approved economic
 * view. Only proact_test.
 */
describe('equipment setup automatic readiness: finance', () => {
  const env = new ActualsWorld();
  const { read, item, policy } = readinessKit(env);
  beforeAll(() => startWithoutPolicies(env));
  afterAll(() => env.stop());
  it('requires margin approval of a USD margin', async () => {
    await policy('valuation_basis', VALUATION_POLICY_V4_BODY);
    const profileId = env.profiles.get(
      `${env.world.unitA1}:${env.products.p1}`,
    )!;
    await env.rows(
      "INSERT INTO valuation_rates (tenant_id, row_version, profile_id, basis, value, currency, per_uom, effective_from, version, state) VALUES ($1, 1, $2, 'contribution_margin', 100, 'USD', 't', $3, 1, 'draft')",
      [env.world.tenantA, profileId, A],
    );
    const pending = await read();
    expect(item(pending, 'margin').status).toBe('needs_attention');
    await env.rows(
      "UPDATE valuation_rates SET state = 'approved', approved_at = now() WHERE profile_id = $1",
      [profileId],
    );
    expect(item(await read(), 'margin').status).toBe('ready');
  });
  it('finance readiness has no exchange-rate check (USD only), also under a stored body that still lists IRR', async () => {
    expect(
      (await read()).checks.map((c: { id: string }) => c.id),
    ).not.toContain('fx');
    // review focus 5: a stored version 3 body with IRR reads as USD only (owner decision 9); nothing converts
    await policy('valuation_basis', {
      ...VALUATION_POLICY_V4_BODY,
      reportingCurrencies: ['IRR', 'USD'],
      fxPolicy: 'snapshot',
    });
    const snapshot = await read();
    expect(snapshot.checks.map((c) => c.id)).not.toContain('fx');
    expect(item(snapshot, 'margin').status).toBe('ready');
  });
  it('margin readiness follows the approved economic view, not contribution margin (6.3b)', async () => {
    // a standard-cost view: the approved contribution margin of the case above is not one of its rates
    await policy('valuation_basis', {
      ...VALUATION_POLICY_V4_BODY,
      defaultBasis: 'standard_cost',
    });
    const standard = item(await read(), 'margin');
    expect(standard.status).toBe('missing');
    expect(standard.detail).toContain('standard cost');
    // the economic view prices lost contribution first: the same approved rate covers it
    expect(viewBases('economic_impact')[0]).toBe('contribution_margin');
    await policy('valuation_basis', VALUATION_POLICY_V4_BODY);
    const economic = item(await read(), 'margin');
    expect(economic.status).toBe('ready');
    expect(economic.detail).toContain('economic');
  });
});
