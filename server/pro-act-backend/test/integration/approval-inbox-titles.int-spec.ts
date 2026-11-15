import { randomUUID } from 'crypto';
import { ApprovalInboxView } from '../../src/v2/approvals/approval-inbox-v2.dto';
import { B, HOUR } from './support/actuals-world';
import { plus } from './support/accounting-world';
import { ReconciliationWorld } from './support/reconciliation-world';
import { signToken } from './support/test-app';

type Item = ApprovalInboxView['items'][number];

const COMPUTED = {
  grain: 'shift',
  dayStart: '06:00',
  lossBasis: 'computed',
  targetSource: 'plan',
  stopsCrossCheck: true,
  accountingUnitId: null,
  identityTolerance: 0,
};

/**
 * UI review 41.2 / 41.10 (fix round 5) on real Postgres: the inbox titles name their record (the period of a change
 * proposal, the stop of a suggested duplicate, the version of a loss accounting change) and the loss accounting line
 * gives the identity tolerance its unit. Test data only.
 */
describe('pending approval titles name their record (UI review 41.2 / 41.10)', () => {
  const env = new ReconciliationWorld();
  let superAdmin = '';

  const inbox = async (kind: string) =>
    (
      (
        await env
          .get(`approval-inbox?kind=${kind}&limit=100`, superAdmin)
          .expect(200)
      ).body as ApprovalInboxView
    ).items;

  const policy = async (version: number, body: object, basedOn?: string) => {
    const [row] = await env.rows<{ id: string }>(
      `INSERT INTO accounting_policies (tenant_id, row_version, policy_kind, unit_id, scope_key, version, body,
              effective_from, approved_at, based_on_id)
       VALUES ($1, 1, 'loss_accounting', $2::uuid, $2::text, $3, $4::jsonb, '2026-01-01T00:00:00Z',
               CASE WHEN $5::uuid IS NULL THEN now() END, $5::uuid)
       RETURNING id`,
      [
        env.world.tenantA,
        env.world.unitA2,
        version,
        JSON.stringify(body),
        basedOn ?? null,
      ],
    );
    return row.id;
  };

  const suggestDuplicate = async (kept: string, evidence: string) => {
    const [row] = await env.rows<{ id: string }>(
      `INSERT INTO stop_reconciliations (tenant_id, unit_id, kept_event_id, evidence_event_id, state, mode,
              suggestion_reason, start_delta_seconds, end_delta_seconds, tolerance_seconds, row_version)
       VALUES ($1, $2, $3, $4, 'suggested', 'manual', 'same_source', 30, 30, 120, 1) RETURNING id`,
      [env.world.tenantA, env.world.unitA1, kept, evidence],
    );
    return row.id;
  };

  beforeAll(async () => {
    await env.start();
    const actor = randomUUID();
    await env.rows(
      "INSERT INTO users (id,name,email,password_hash,role,tenant_id) VALUES ($1,'Titles SuperAdmin',$2,'x','SuperAdmin',$3)",
      [actor, actor + '@test.local', env.world.tenantA],
    );
    superAdmin = signToken(env.app, {
      userId: actor,
      tenantId: env.world.tenantA,
      role: 'SuperAdmin',
    });
  });
  afterAll(() => env.stop());

  it('a period change proposal is titled by its period: operational day, then "Shift A"', async () => {
    const [period] = await env.rows<{ local_date: string; revision: string }>(
      `SELECT to_char(p.local_date, 'YYYY-MM-DD') AS local_date,
              (SELECT ar.id FROM accounting_revisions ar WHERE ar.period_id = p.id LIMIT 1) AS revision
         FROM production_periods p WHERE p.id = $1`,
      [env.periodA1],
    );
    const [proposal] = await env.rows<{ id: string }>(
      `INSERT INTO period_change_proposals (tenant_id, row_version, period_id, unit_id, approved_revision_id, trigger,
              state, before)
       VALUES ($1, 1, $2, $3, $4, 'event_change', 'open', '{}'::jsonb) RETURNING id`,
      [env.world.tenantA, env.periodA1, env.world.unitA1, period.revision],
    );
    const row = (await inbox('change-proposal')).find(
      (item) => item.id === proposal.id,
    ) as Item;
    expect(row.title).toBe(`${period.local_date} · Shift A`);
  });

  it('a suggested duplicate is titled by what stopped: the kept stop’s reason, else "Stop (not coded)"', async () => {
    const reason = await env.reasonCode('GEARBOX');
    const [{ name }] = await env.rows<{ name: string }>(
      'SELECT name FROM reason_codes WHERE id = $1',
      [reason],
    );
    const coded = await env.lossEvent(env.world.unitA1, plus(B, HOUR), 1, {
      reasonCodeId: reason,
    });
    const uncoded = await env.lossEvent(env.world.unitA1, plus(B, 3 * HOUR), 1);
    const evidence = await env.lossEvent(
      env.world.unitA1,
      plus(B, 5 * HOUR),
      1,
    );
    const named = await suggestDuplicate(coded, evidence);
    const bare = await suggestDuplicate(uncoded, evidence);
    const rows = await inbox('stop-merge');
    expect(rows.find((item) => item.id === named)?.title).toBe(`${name} stop`);
    expect(rows.find((item) => item.id === bare)?.title).toBe(
      'Stop (not coded)',
    );
  });

  it('a loss accounting change names its version, and its identity tolerance reads in tonnes', async () => {
    const approved = await policy(1, COMPUTED);
    const pending = await policy(
      2,
      { ...COMPUTED, identityTolerance: 0.5 },
      approved,
    );
    const row = (await inbox('loss-accounting')).find(
      (item) => item.id === pending,
    ) as Item;
    expect(row.title).toBe('Loss accounting · version 2');
    expect(row.headline).toMatchObject({
      key: 'body.identityTolerance',
      before: '0',
      after: '0.5',
      unit: 't',
      changed: true,
    });
  });
});
