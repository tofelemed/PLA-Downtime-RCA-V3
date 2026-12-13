import { randomUUID } from 'crypto';
import { ActualsWorld, A, MINUTE } from './support/actuals-world';
import { plus } from './support/accounting-world';
import {
  READINESS_TO,
  readinessKit,
  startWithoutPolicies,
} from './support/readiness-kit';
import { OEE_POLICY_DEFAULT } from '../../src/periods/engine-policy-bodies';
import {
  LOSS_ACCOUNTING_DEFAULT,
  newPolicyBody,
} from '../../src/periods/loss-accounting-policy';
import { insertCadenceRows } from './support/cadence-world';
import { plantPolicyTemplates } from '../../src/policies/plant-policy-seeds';
import { ReadinessStore } from '../../src/v2/equipment-setup/readiness-store';
import { ProductionProfile } from '../../src/profiles/entities/production-profile.entity';
import { ReadinessProfilesService } from '../../src/v2/equipment-setup/readiness-profiles.service';
import { anonymousContext } from '../../src/common/context/request-context';

/**
 * Only proact_test: actual scoped SQL and approvals; no broker or live-plant writes. The finance (margin) cases live in
 * equipment-readiness-finance.int-spec.ts (split at 400 lines, P4 review #12). The telemetry checks (signals, state
 * mapping, source priority, state and output coverage, code mapping) went with the MQTT simplification (12 Dec 2026).
 */
describe('equipment setup automatic readiness', () => {
  const env = new ActualsWorld();
  const to = READINESS_TO;
  const { query, read, item, policy } = readinessKit(env);
  /** An approved version of the unit's own scope from A, signed off by a person. */
  const unitVersion = (kind: string, unitId: string, body: object) =>
    env.rows(
      `INSERT INTO accounting_policies (tenant_id, row_version, policy_kind, unit_id, scope_key, version, body, effective_from, approved_at, approved_by)
       VALUES ($1, 1, $2, $3::uuid, $3::text, (SELECT coalesce(max(version), 0) + 1 FROM accounting_policies WHERE tenant_id = $1 AND policy_kind = $2 AND scope_key = $3::text), $4, $5, $5, $6)`,
      [env.world.tenantA, kind, unitId, body, A, randomUUID()],
    );
  /** the plant rules no earlier case gave an approved version */
  const SIGNED_KINDS = [
    'month_close',
    'reconciliation_sla',
    'coverage_gate',
    'reconciliation_tolerance',
    'rca_policy',
    'work_reminders',
    'loss_accounting',
  ];
  // The fixture setup may resolve defaults elsewhere; readiness itself must never seed missing policies.
  beforeAll(() => startWithoutPolicies(env));
  afterAll(() => env.stop());
  it('detects missing records while resolving existing published/approved production configuration', async () => {
    const snapshot = await read();
    expect(item(snapshot, 'profile').status).toBe('ready');
    expect(item(snapshot, 'planning_rate').status).toBe('ready');
    expect(item(snapshot, 'sustained_rate').status).toBe('ready');
    expect(item(snapshot, 'calendar').status).toBe('ready');
    expect(item(snapshot, 'stop_policy').status).toBe('missing');
    for (const removed of ['authority', 'signals', 'state_coverage'])
      expect(snapshot.checks.map((c) => c.id)).not.toContain(removed);
    expect(item(snapshot, 'events').status).toBe('not_checked');
    // owner N4: every plant rule without an approved version is named as not configured
    expect(item(snapshot, 'policy_signoff')).toMatchObject({
      stepId: 'cadence',
      label: 'Plant rules signed off',
      status: 'missing',
    });
    expect(item(snapshot, 'policy_signoff').detail).toContain(
      'Not configured: Month close, Reconciliation deadlines, Coverage gate, Tolerance and coding gates, OEE rules, RCA triggers, Work reminders, Loss accounting',
    );
    expect(
      await env.rows(
        'SELECT id FROM accounting_policies WHERE tenant_id = $1',
        [env.world.tenantA],
      ),
    ).toEqual([]);
    expect(JSON.stringify(snapshot)).not.toContain('endpointConfig');
  });
  it('rejects foreign ids and other units even when a caller can read its own unit', async () => {
    await env
      .get(`equipment-setup/readiness?${query()}`, env.adminB)
      .expect(404);
    await env
      .get(`equipment-setup/readiness?${query({ productId: env.products.pB })}`)
      .expect(404);
    await env
      .get(`equipment-setup/readiness?${query({ connectionId: randomUUID() })}`)
      .expect(404);
    const token = await env.unitUser(env.world.unitA1, 'viewer');
    await env.get(`equipment-setup/readiness?${query()}`, token).expect(200);
    await env
      .get(
        `equipment-setup/readiness?${query({ unitId: env.world.unitA2 })}`,
        token,
      )
      .expect(404);
    await env
      .get(`equipment-setup/readiness?${query({ planId: randomUUID() })}`)
      .expect(404);
    await env
      .get(`equipment-setup/readiness?${query({ periodId: randomUUID() })}`)
      .expect(404);
  });
  it('validates its contract and refuses arbitrary or unbounded windows', async () => {
    await env
      .get(`equipment-setup/readiness?${query({ unitId: 'bad-id' })}`)
      .expect(422);
    await env.get(`equipment-setup/readiness?${query({ to: A })}`).expect(422);
    await env
      .get(
        `equipment-setup/readiness?${query({ to: plus(A, 32 * 86_400_000) })}`,
      )
      .expect(422);
    await env
      .get(
        `equipment-setup/readiness?${query({ tenantId: env.world.tenantA })}`,
      )
      .expect(400);
  });
  it('the stop policy reads the approved OEE rules; no source priority is needed (MQTT simplification)', async () => {
    await policy('oee_policy', OEE_POLICY_DEFAULT);
    const snapshot = await read();
    expect(item(snapshot, 'stop_policy').status).toBe('ready');
    expect(snapshot.checks.map((c) => c.id)).not.toContain('authority');
  });
  it("readiness reports the plant's explicit choices (C03)", async () => {
    const unit = env.world.unitA1;
    await unitVersion('loss_accounting', unit, {
      ...newPolicyBody(LOSS_ACCOUNTING_DEFAULT),
      lossBasis: 'declared',
      targetSource: 'declared',
    });
    // P4 4.2b (D-P4-2): declared needs the unit's PLA cadence row
    await insertCadenceRows(env, unit, [
      { fromDate: '2027-02-01', grain: 'shift' },
    ]);
    await unitVersion('oee_policy', unit, {
      ...OEE_POLICY_DEFAULT,
      stopEvents: { deriveFromState: false },
    });
    const snapshot = await read();
    expect(item(snapshot, 'stop_policy').status).toBe('ready');
    expect(item(snapshot, 'stop_policy').detail).toContain('Declared basis');
    await env.rows(
      `DELETE FROM accounting_policies WHERE tenant_id = $1 AND unit_id = $2`,
      [env.world.tenantA, unit],
    );
    await env.rows(`DELETE FROM unit_period_grains WHERE unit_id = $1`, [unit]);
  });
  it('policy_signoff lists backfilled defaults nobody signed off', async () => {
    // the stop policy in force gets a person's sign-off; the other rules a signed-off template
    await env.rows(
      'UPDATE accounting_policies SET approved_by = $2 WHERE tenant_id = $1 AND approved_at IS NOT NULL',
      [env.world.tenantA, randomUUID()],
    );
    const templates = new Map(
      plantPolicyTemplates().map((t) => [t.kind as string, t.body]),
    );
    for (const kind of SIGNED_KINDS) {
      await policy(kind, templates.get(kind) ?? {}, true, randomUUID());
    }
    expect(item(await read(), 'policy_signoff').status).toBe('ready');
    // approved_at set, approved_by NULL: a system row (a backfill or a pre-P6 first-use seed)
    await policy(
      'reconciliation_tolerance',
      templates.get('reconciliation_tolerance') ?? {},
      true,
      null,
    );
    const signoff = item(await read(), 'policy_signoff');
    expect(signoff.status).toBe('needs_attention');
    expect(signoff.detail).toContain('Tolerance and coding gates');
  });
  it('checks the remembered plan and period for the selected unit and product without approving them', async () => {
    const plan = await env.approvedPlan(env.world.unitA1);
    expect(item(await read({ planId: plan.id }), 'plan').status).toBe('ready');
    expect(
      item(await read({ planId: plan.id, productId: env.products.p2 }), 'plan')
        .status,
    ).toBe('needs_attention');
    await env.materialize([env.world.unitA1], A, to);
    const periodId = await env.periodId(env.world.unitA1, A);
    const result = await read({ planId: plan.id, periodId });
    expect(item(result, 'period').status).toBe('needs_attention');
    expect(item(result, 'day').status).toBe('needs_attention');
    const other = await env.createPlan({ unitId: env.world.unitA2 });
    await env
      .get(`equipment-setup/readiness?${query({ planId: other.id })}`)
      .expect(404);
  });
  it('7.8: connection, cadence and MQTT message types are reported (no code mapping since 12 Dec 2026); a cadence row in force reads its grain and date', async () => {
    const before = await read();
    expect(item(before, 'cadence')).toMatchObject({
      stepId: 'cadence',
      label: 'PLA cadence',
      status: 'ready',
    });
    expect(item(before, 'message_types')).toMatchObject({
      stepId: 'connection',
      label: 'MQTT message types for the unit',
    });
    expect(item(before, 'connection')).toMatchObject({
      stepId: 'connection',
      label: 'Saved MQTT connection',
    });
    expect(before.checks.map((c) => c.id)).not.toContain('code_mapping');
    await insertCadenceRows(env, env.world.unitA1, [
      { fromDate: '2027-02-01', grain: 'day' },
    ]);
    try {
      expect(item(await read(), 'cadence')).toMatchObject({
        status: 'ready',
        detail: 'PLA per day from 2027-02-01',
      });
    } finally {
      await env.rows('DELETE FROM unit_period_grains WHERE unit_id = $1', [
        env.world.unitA1,
      ]);
    }
  });

  it('reports rate gaps and bounds every version lookup without loading the plant catalog', async () => {
    const profileId = env.profiles.get(
      `${env.world.unitA1}:${env.products.p1}`,
    )!;
    await env.rows(
      "UPDATE unit_product_rates SET effective_to = $2 WHERE profile_id = $1 AND rate_kind = 'planning'",
      [profileId, plus(A, 2 * MINUTE)],
    );
    expect(item(await read(), 'planning_rate')).toMatchObject({
      status: 'needs_attention',
      coverage: 0.4,
    });
    const context = {
      ...anonymousContext('test'),
      tenantId: env.world.tenantA,
      isSuperAdmin: true,
    };
    const builder = env.app
      .get(ReadinessStore)
      .query(ProductionProfile, context, 'unitId')
      .andWhere('r.unitId = :unitId', { unitId: env.world.unitA1 });
    expect(builder.getSql()).toContain('tenant_id');
    const explain = await env.rows<{ 'QUERY PLAN': string }>(
      `EXPLAIN ${builder.take(501).getQueryAndParameters()[0]}`,
      builder.take(501).getQueryAndParameters()[1],
    );
    expect(explain.map((row) => row['QUERY PLAN']).join(' ')).toContain(
      'Limit',
    );
    expect(env.app.get(ReadinessProfilesService)).toBeDefined();
  });
});
