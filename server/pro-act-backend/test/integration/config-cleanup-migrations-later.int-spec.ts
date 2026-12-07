import { randomUUID } from 'crypto';
import { REMINDER_SEED_NOTE } from '../../src/database/migrations/1795300600000-WorkReminderPolicy';
import { WORK_REMINDER_DEFAULT } from '../../src/domain/notifications/work-reminder-policy';
import { IntegrationHarness } from './harness';
import { revertThrough } from './support/migration-steps';
import { schemaProbe } from './support/schema-probe';

/**
 * P6 configuration cleanup migrations, the later ones (WorkReminderPolicy, DropOeeCodesAndCadence, DropFeatureFlags;
 * split from config-cleanup-migrations.int-spec.ts at 400 lines, P4 review #12): each case reverts through its
 * migration, asserts, and runs up again.
 */
describe('P6 config cleanup migrations (later)', () => {
  const harness = new IntegrationHarness();

  beforeAll(async () => {
    await harness.start();
  });

  afterAll(async () => {
    await harness.stop();
  });

  const {
    query,
    columnExists,
    tableExists,
    constraintExists,
    indexExists,
    enumValues,
    rowCount,
  } = schemaProbe(harness);

  const REMINDERS = 'WorkReminderPolicy1795300600000';

  async function insertTenant(code: string): Promise<string> {
    const [organizationId, tenantId] = [randomUUID(), randomUUID()];
    await query(
      `INSERT INTO organizations (id, code, name, is_active) VALUES ($1, $2, 'Org', true)`,
      [organizationId, `ORG-${organizationId.slice(0, 8)}`],
    );
    await query(
      `INSERT INTO tenants (id, code, name, organization_id, is_active, timezone, calendar_system, week_start, weekend_days)
       VALUES ($1, $2, $2, $3, true, 'Asia/Tehran', 'persian', 'saturday', '{4,5}')`,
      [tenantId, `${code}-${tenantId.slice(0, 8)}`, organizationId],
    );
    return tenantId;
  }

  const policyRows = (tenantId: string, kind: string) =>
    query<{
      id: string;
      version: number;
      approved_by: string | null;
      approved_at: Date | null;
      notes: string | null;
      body: unknown;
    }>(
      `SELECT "id", "version", "approved_by", "approved_at", "notes", "body" FROM "accounting_policies"
        WHERE "tenant_id" = $1 AND "policy_kind"::text = $2 ORDER BY "version"`,
      [tenantId, kind],
    );

  const historyOf = (id: string) =>
    query<{
      actor_id: string | null;
      service: string | null;
      action: string;
      detail: unknown;
    }>(
      `SELECT "actor_id", "service", "action", "detail" FROM "audit_log"
        WHERE "entity_type" = 'accounting_policy' AND "entity_id" = $1 ORDER BY "at"`,
      [id],
    );

  it('WorkReminderPolicy runs on a database whose kind enum was committed earlier; down removes the kind and its rows (F03)', async () => {
    await revertThrough(harness, REMINDERS); // now at 1795300500000, committed
    expect(await enumValues('accounting_policy_kind')).not.toContain(
      'work_reminders',
    );
    const tenantId = await insertTenant('HDPE-REM');
    await harness.runMigrations(); // the rest in one transaction, as on boot
    expect(await enumValues('accounting_policy_kind')).toContain(
      'work_reminders',
    );
    const rows = await policyRows(tenantId, 'work_reminders');
    expect(
      rows.map(({ version, approved_by, notes, body }) => ({
        version,
        approved_by,
        notes,
        body,
      })),
    ).toEqual([
      {
        version: 1,
        approved_by: null,
        notes: REMINDER_SEED_NOTE,
        body: WORK_REMINDER_DEFAULT,
      },
    ]);
    const [seed] = rows;
    expect(seed.approved_at).toBeInstanceOf(Date);
    const history = await historyOf(seed.id);
    expect(
      history.map((entry) => ({
        actor_id: entry.actor_id,
        service: entry.service,
        action: entry.action,
        migration: (entry.detail as { migration?: unknown }).migration,
      })),
    ).toEqual([
      {
        actor_id: null,
        service: 'migration',
        action: 'policy.work_reminders.approved',
        migration: REMINDERS,
      },
    ]); // N2: "System (migration)"
    await revertThrough(harness, REMINDERS);
    expect(await enumValues('accounting_policy_kind')).not.toContain(
      'work_reminders',
    );
    expect(await historyOf(seed.id)).toEqual([]);
    expect(await rowCount('accounting_policies', seed.id)).toBe(0);
    await harness.runMigrations();
  });

  it('DropOeeCodesAndCadence: down restores oee_codes, both event columns with FK and index, and signals.cadence_seconds', async () => {
    const columns = async () => [
      await columnExists('production_events', 'oee_code_id'),
      await columnExists('event_coding', 'oee_code_id'),
      await columnExists('event_coding', 'oee_code_version_id'),
      await columnExists('signals', 'cadence_seconds'),
    ];
    expect(await tableExists('oee_codes')).toBe(false);
    expect(await columns()).toEqual([false, false, false, false]);
    expect(await enumValues('code_library_kind')).toEqual(['reason', 'impact']);
    await revertThrough(harness, 'DropOeeCodesAndCadence1795300400000');
    expect(await tableExists('oee_codes')).toBe(true);
    expect(await columns()).toEqual([true, true, true, true]);
    expect(
      await constraintExists(
        'production_events',
        'FK_165571c3016f2aae50852324396',
      ),
    ).toBe(true);
    expect(
      await constraintExists('event_coding', 'FK_4e8136c698ead2d487411c64e4c'),
    ).toBe(true);
    expect(await indexExists('IDX_production_events_oee_code')).toBe(true);
    expect(await indexExists('IDX_event_coding_oee_code_version_id')).toBe(
      true,
    );
    const policies = await query(
      `SELECT 1 FROM pg_policies WHERE tablename = 'oee_codes' AND policyname = 'tenant_isolation'`,
    );
    expect(policies).toHaveLength(1);
    expect(await enumValues('code_library_kind')).toContain('oee');
    await harness.runMigrations();
    expect(await tableExists('oee_codes')).toBe(false);
    expect(await columns()).toEqual([false, false, false, false]);
  });

  it('DropFeatureFlags: up drops feature_flags; down recreates it with its unique key index and tenant RLS policy', async () => {
    expect(await tableExists('feature_flags')).toBe(false);
    await revertThrough(harness, 'DropFeatureFlags1795300800000');
    expect(await tableExists('feature_flags')).toBe(true);
    const policies = await query(
      `SELECT 1 FROM pg_policies WHERE tablename = 'feature_flags' AND policyname = 'tenant_isolation'`,
    );
    expect(policies).toHaveLength(1);
    const indexes = await query(
      `SELECT 1 FROM pg_indexes WHERE tablename = 'feature_flags' AND indexname = 'UQ_feature_flags_tenant_key'`,
    );
    expect(indexes).toHaveLength(1);
    await harness.runMigrations();
    expect(await tableExists('feature_flags')).toBe(false);
  });
});
