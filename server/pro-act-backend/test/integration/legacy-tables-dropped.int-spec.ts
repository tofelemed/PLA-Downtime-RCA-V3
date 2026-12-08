import { IntegrationHarness } from './harness';
import { revertThrough } from './support/migration-steps';
import { schemaProbe } from './support/schema-probe';
import { EventWorld, seedEventWorld } from './support/seed-event-world';

const VIEWS_MIGRATION = 'DropLegacyReportViews1795802000000';
const KIND_MIGRATION = 'ReviewItemKindWithoutWindowMismatch1795802100000';
const REMOVED_KIND = 'declared_window_mismatch';

/** The columns of each v1 view as `AccountingEngine` / `KpiResults` created them, in order. */
const VIEW_COLUMNS: Record<string, string[]> = {
  production_losses_v: [
    'slice_id',
    'period_id',
    'tenant_id',
    'unit_id',
    'product_id',
    'plan_id',
    'local_date',
    'shift_name',
    'period',
    'utc_start',
    'utc_end',
    'actual',
    'actual_gross',
    'actual_uom',
    'actual_quality',
    'coverage_ratio',
    'short_range_plan',
    'plan_uom',
    'actuals_run_id',
    'calculation_run_id',
    'losses',
    'unaccounted_loss',
    'gap',
    'overproduction',
    'plan_flags',
    'action',
  ],
  loss_categories_v: [
    'loss_line_id',
    'tenant_id',
    'unit_id',
    'period_id',
    'slice_id',
    'product_id',
    'run_id',
    'category',
    'reason_code_id',
    'impact_code_id',
    'oee_component',
    'schedule_class',
    'quantity',
    'uom',
    'basis',
    'source',
    'cause_event_id',
    'segment_start',
    'segment_end',
  ],
  oee_summaries_v: [
    'id',
    'period_id',
    'tenant_id',
    'unit_id',
    'plan_id',
    'period',
    'utc_start',
    'utc_end',
    'calculation_run_id',
    'revision_lifecycle',
    'availability',
    'performance',
    'quality',
    'oee',
    'planned_production_time',
    'actual_production_time',
    'downtime',
    'organization_id',
    'created_at',
    'updated_at',
  ],
};

/** `event_review_item_kind` before 8.2d, in its order (`DeclaredDayReviewKinds`). */
const KINDS_BEFORE = [
  'source_vs_override_conflict',
  'late_correction',
  'retraction',
  'pending_source_confirmation',
  'declared_identity_mismatch',
  REMOVED_KIND,
  'duplicate_declared_loss',
  'source_reason_changed',
  'declared_grain_mismatch',
  'declared_unknown_shift',
  'declared_date_window_mismatch',
  'production_date_mismatch',
];

/**
 * Phase 8 8.2d on real Postgres: the v1 compatibility views and the review-item kind `declared_window_mismatch` are
 * gone at the head; each migration's down restores what was there (split from `legacy-intake-removed.int-spec.ts`,
 * which passed 400 lines).
 */
describe('P8 compatibility paths dropped (8.2d)', () => {
  const harness = new IntegrationHarness();
  const probe = schemaProbe(harness);
  let world: EventWorld;

  const columnsOf = async (view: string) =>
    (
      await probe.query<{ column_name: string }>(
        `SELECT column_name FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name = $1 ORDER BY ordinal_position`,
        [view],
      )
    ).map((row) => row.column_name);

  beforeAll(async () => {
    await harness.start();
    world = await seedEventWorld(harness.dataSource);
  });

  afterAll(() => harness.stop());

  it('DropLegacyReportViews: the views are gone; down recreates them with their columns, readable by the RLS role', async () => {
    const views = Object.keys(VIEW_COLUMNS);
    for (const view of views) expect(await probe.tableExists(view)).toBe(false);
    await revertThrough(harness, VIEWS_MIGRATION);
    for (const view of views) {
      expect(await columnsOf(view)).toEqual(VIEW_COLUMNS[view]);
      await expect(
        probe.query(`SELECT * FROM "${view}" LIMIT 1`),
      ).resolves.toBeDefined();
      const [{ granted }] = await probe.query<{ granted: boolean }>(
        `SELECT has_table_privilege('proact_rls_user', $1, 'SELECT') AS granted`,
        [`public.${view}`],
      );
      expect(granted).toBe(true);
    }
    await harness.runMigrations();
    for (const view of views) expect(await probe.tableExists(view)).toBe(false);
    expect(await harness.pendingSchemaChanges()).toEqual([]);
  });

  it('ReviewItemKindWithoutWindowMismatch: the kind is gone; down re-adds it in its place; up refuses a stored row of it', async () => {
    expect(await probe.enumValues('event_review_item_kind')).toEqual(
      KINDS_BEFORE.filter((kind) => kind !== REMOVED_KIND),
    );
    await revertThrough(harness, KIND_MIGRATION);
    expect(await probe.enumValues('event_review_item_kind')).toEqual(
      KINDS_BEFORE,
    );
    const [item] = await probe.query<{ id: string }>(
      `INSERT INTO event_review_items (tenant_id, row_version, event_id, kind, state)
       VALUES ($1, 1, $2, $3, 'dismissed') RETURNING id`,
      [world.tenantA, world.events.e1, REMOVED_KIND],
    );
    await expect(harness.runMigrations()).rejects.toThrow(
      `1 event_review_items still have kind ${REMOVED_KIND}`,
    );
    await probe.query(`DELETE FROM event_review_items WHERE id = $1`, [
      item.id,
    ]);
    await harness.runMigrations();
    expect(await probe.enumValues('event_review_item_kind')).not.toContain(
      REMOVED_KIND,
    );
    expect(await harness.pendingSchemaChanges()).toEqual([]);
  });
});
