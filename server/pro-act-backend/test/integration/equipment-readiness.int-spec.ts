import { SampleStore } from '../../src/signals/sample-store';
import { randomUUID } from 'crypto';
import { ActualsWorld, A, MINUTE, SignalSpec } from './support/actuals-world';
import { plus } from './support/accounting-world';
import { EquipmentReadinessView } from '../../src/v2/equipment-setup/readiness-v2.view';
import { OEE_POLICY_DEFAULT } from '../../src/periods/engine-policy-bodies';
import { SOURCE_AUTHORITY_DEFAULT } from '../../src/periods/policy-bodies';
import {
  LOSS_ACCOUNTING_DEFAULT,
  newPolicyBody,
} from '../../src/periods/loss-accounting-policy';
import { insertCadenceRows } from './support/cadence-world';
import { plantPolicyTemplates } from '../../src/policies/plant-policy-seeds';
import { viewBases } from '../../src/domain/valuation/economic-view';
import { VALUATION_POLICY_V4_BODY } from '../../src/domain/valuation/valuation-policy';
import { ReadinessStore } from '../../src/v2/equipment-setup/readiness-store';
import { ProductionProfile } from '../../src/profiles/entities/production-profile.entity';
import { ReadinessProfilesService } from '../../src/v2/equipment-setup/readiness-profiles.service';
import { anonymousContext } from '../../src/common/context/request-context';

/** Only proact_test: actual scoped SQL, approvals and stored telemetry; no broker or live-plant writes. */
describe('equipment setup automatic readiness', () => {
  const env = new ActualsWorld();
  const to = plus(A, 5 * MINUTE);
  let stateId: string, outputId: string;
  const query = (extra: Record<string, string> = {}) =>
    new URLSearchParams({
      unitId: env.world.unitA1,
      productId: env.products.p1,
      from: A,
      to,
      connectionId: env.connections.mqtt,
      ...extra,
    }).toString();
  const read = async (extra: Record<string, string> = {}, token = env.admin) =>
    (
      await env
        .get(`equipment-setup/readiness?${query(extra)}`, token)
        .expect(200)
    ).body as EquipmentReadinessView;
  const item = (snapshot: EquipmentReadinessView, id: string) =>
    snapshot.checks.find((row) => row.id === id)!;
  /** A plant-wide version from A; `approvedBy` null with `approved` = a system row nobody signed off. */
  const policy = async (
    kind: string,
    body: object,
    approved = true,
    approvedBy: string | null = null,
  ) =>
    env.rows(
      `INSERT INTO accounting_policies (tenant_id, row_version, policy_kind, scope_key, version, body, effective_from, approved_at, approved_by) VALUES ($1, 1, $2, 'tenant', (SELECT coalesce(max(version), 0) + 1 FROM accounting_policies WHERE tenant_id = $1 AND policy_kind = $2), $3, $4, $5, $6)`,
      [
        env.world.tenantA,
        kind,
        body,
        A,
        approved ? new Date(A) : null,
        approvedBy,
      ],
    );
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
  beforeAll(async () => {
    await env.start();
    // The fixture setup may resolve defaults elsewhere; readiness itself must never seed missing policies.
    await env.rows('DELETE FROM accounting_policies WHERE tenant_id = $1', [
      env.world.tenantA,
    ]);
  });
  afterAll(() => env.stop());
  it('detects missing records while resolving existing published/approved production configuration', async () => {
    const snapshot = await read();
    expect(item(snapshot, 'profile').status).toBe('ready');
    expect(item(snapshot, 'planning_rate').status).toBe('ready');
    expect(item(snapshot, 'sustained_rate').status).toBe('ready');
    expect(item(snapshot, 'calendar').status).toBe('ready');
    expect(item(snapshot, 'stop_policy').status).toBe('missing');
    expect(item(snapshot, 'authority').status).toBe('missing');
    expect(item(snapshot, 'state_coverage').status).toBe('missing');
    expect(item(snapshot, 'events').status).toBe('not_checked');
    // owner N4: every plant rule without an approved version is named as not configured
    expect(item(snapshot, 'policy_signoff')).toMatchObject({
      stepId: 'plant',
      label: 'Plant rules signed off',
      status: 'missing',
    });
    expect(item(snapshot, 'policy_signoff').detail).toContain(
      'Not configured: Month close, Reconciliation deadlines, Coverage gate, Tolerance and coding gates, OEE rules, RCA triggers, Work reminders, Loss accounting, Source priority',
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
  it('does not accept a draft MQTT priority as approval', async () => {
    await policy(
      'source_authority',
      { ...SOURCE_AUTHORITY_DEFAULT, primarySource: 'mqtt', fallback: null },
      false,
    );
    await policy('oee_policy', OEE_POLICY_DEFAULT);
    const snapshot = await read();
    expect(item(snapshot, 'authority').status).toBe('needs_attention');
    expect(item(snapshot, 'stop_policy').status).toBe('ready');
    await env.rows(
      "UPDATE accounting_policies SET approved_at = $2 WHERE tenant_id = $1 AND policy_kind = 'source_authority'",
      [env.world.tenantA, A],
    );
    expect(item(await read(), 'authority')).toMatchObject({
      status: 'ready',
      detail: 'Approved primary output source: mqtt',
    });
  });
  it("readiness reports the plant's explicit choices (C03)", async () => {
    const unit = env.world.unitA1;
    await unitVersion('source_authority', unit, {
      ...SOURCE_AUTHORITY_DEFAULT,
      primarySource: 'manual',
      fallback: null,
    });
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
    expect(item(snapshot, 'authority').status).toBe('ready');
    expect(item(snapshot, 'authority').detail).toContain('manual');
    expect(item(snapshot, 'stop_policy').status).toBe('ready');
    expect(item(snapshot, 'stop_policy').detail).toContain('Declared basis');
    await env.rows(
      `DELETE FROM accounting_policies WHERE tenant_id = $1 AND unit_id = $2`,
      [env.world.tenantA, unit],
    );
    await env.rows(`DELETE FROM unit_period_grains WHERE unit_id = $1`, [unit]);
  });
  it('policy_signoff lists backfilled defaults nobody signed off', async () => {
    // the stop policy and source priority in force get a person's sign-off; the other rules a signed-off template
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
  it('quantifies stored output and state with the real engines, without saving any observations or calculations', async () => {
    stateId = await env.signal({
      unitId: env.world.unitA1,
      semanticType: 'state',
      connection: 'mqtt',
      from: A,
      to: plus(A, 86_400_000),
    } as unknown as SignalSpec);
    outputId = await env.signal({
      unitId: env.world.unitA1,
      semanticType: 'rate',
      connection: 'mqtt',
      from: A,
      to: plus(A, 86_400_000),
      productId: env.products.p1,
      maxGapSeconds: 120,
      isAuthority: true,
    });
    await env
      .post('unit-state-mappings', {
        unitId: env.world.unitA1,
        signalId: stateId,
        rules: [{ match: '1', state: 'running' }],
        expectedIntervalSeconds: 60,
        staleAfterIntervals: 3,
        isHeartbeat: true,
        effectiveFrom: A,
      })
      .expect(201);
    await env.samples(stateId, A, [
      [0, '1'],
      [1, '1'],
      [2, '1'],
      [3, '1'],
      [4, '1'],
    ]);
    await env.samples(outputId, A, [
      [0, '90'],
      [1, '90'],
      [2, '90'],
      [3, '90'],
      [4, '90'],
      [5, '90'],
    ]);
    const before = await env.rows<{ count: number }>(
      'SELECT count(*)::int AS count FROM measurement_samples WHERE tenant_id = $1',
      [env.world.tenantA],
    );
    const snapshot = await read();
    expect(item(snapshot, 'authority').status).toBe('ready');
    expect(item(snapshot, 'signals').status).toBe('ready');
    expect(item(snapshot, 'state_mapping').coverage).toBe(1);
    expect(item(snapshot, 'state_coverage')).toMatchObject({
      status: 'ready',
      coverage: 1,
    });
    expect(item(snapshot, 'output_coverage')).toMatchObject({
      status: 'ready',
      coverage: 1,
    });
    expect(
      await env.rows(
        'SELECT count(*)::int AS count FROM measurement_samples WHERE tenant_id = $1',
        [env.world.tenantA],
      ),
    ).toEqual(before);
    expect(
      await env.rows('SELECT id FROM calculation_runs WHERE tenant_id = $1', [
        env.world.tenantA,
      ]),
    ).toEqual([]);
  });
  it('surfaces bad-quality data and heartbeat staleness instead of inventing complete telemetry', async () => {
    await env.app.get(SampleStore).insertSample({
      tenantId: env.world.tenantA,
      signalId: outputId,
      observedAt: new Date(plus(A, 2 * MINUTE)),
      value: '90',
      stateName: null,
      stateValue: null,
      quality: 'bad',
      qualityFlags: null,
      rawId: randomUUID(),
      rawReceivedAt: new Date(),
      sourceRevision: '2',
    });
    const bad = await read();
    expect(item(bad, 'output_coverage').status).toBe('needs_attention');
    expect(item(bad, 'output_coverage').coverage).toBeLessThan(1);
    const stale = await read({ to: plus(A, 10 * MINUTE) });
    expect(item(stale, 'state_coverage').status).toBe('needs_attention');
    expect(item(stale, 'state_coverage').coverage).toBeLessThan(1);
  });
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
  it('7.8: cadence, MQTT message types and gateway code mapping are reported; a cadence row in force reads its grain and date', async () => {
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
    expect(item(before, 'code_mapping')).toMatchObject({
      stepId: 'connection',
      label: 'Gateway codes mapped',
      status: 'ready',
    });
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
