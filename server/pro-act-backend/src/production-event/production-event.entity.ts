import {
  Check,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  VersionColumn,
} from 'typeorm';
import { Tenant } from '../tenant/tenant.entity';
import { ClassificationBasis } from '../code-library/classification-basis';
import { DeclaredFigures } from '../domain/events/declared-figures';
import { ReasonWeight } from '../domain/events/reason-weights';
import { ProductionPlan } from '../production-plan/production-plan.entity';
import { Unit } from '../unit/unit.entity';
import { Asset } from '../asset/asset.entity';
import { ImpactCode } from '../impact-code/impact-code.entity';
import { OEECode } from '../oee-code/oee-code.entity';
import { RCA } from '../rca/rca.entity';
import { ReasonCode } from '../reason-code/reason-code.entity';
import { Product } from '../product/product.entity';
import { IntegrationConnection } from '../intake/entities/integration-connection.entity';
import {
  CODING_STATES,
  CodingState,
  IMPACT_MODES,
  ImpactMode,
  OEE_COMPONENTS,
  OeeComponent,
  PHYSICAL_STATES,
  PHYSICAL_TYPES,
  PhysicalState,
  PhysicalType,
  RCA_STATES,
  RcaState,
  SCHEDULE_CLASSES,
  ScheduleClass,
  SOURCE_KINDS,
  SourceKind,
} from '../domain/events/event-classification';
import { ImpactBasis } from '../domain/reliability/unit-impact';

/** `[start, end)` in seconds; null while the event is open (spec §3.3). Postgres computes it. */
export const DURATION_SECONDS_EXPRESSION =
  'CASE WHEN "end_time" IS NULL THEN NULL ELSE EXTRACT(EPOCH FROM ("end_time" - "start_time")) END';

@Entity('production_events')
@Check(
  'CHK_production_events_reason_weights',
  `"reason_weights" IS NULL OR jsonb_typeof("reason_weights") = 'array'`,
)
@Check(
  'CHK_production_events_interval',
  '"end_time" IS NULL OR "end_time" > "start_time"',
)
@Check(
  'CHK_production_events_impact_fraction',
  '"impact_fraction" IS NULL OR ("impact_fraction" >= 0 AND "impact_fraction" <= 1)',
)
@Check(
  'CHK_production_events_impact_basis',
  `"impact_basis" IN ('default', 'stated', 'unit_rule', 'standby_takeover')`,
)
@Check(
  'CHK_production_events_planned_end',
  '"planned_end_time" IS NULL OR "planned_end_time" > "start_time"',
)
@Check(
  'CHK_production_events_transition_products',
  '("from_product_id" IS NULL) = ("to_product_id" IS NULL) AND ("from_product_id" IS NULL OR "from_product_id" <> "to_product_id")',
)
@Check(
  'CHK_production_events_recovery_not_self',
  '"recovery_of_event_id" IS NULL OR "recovery_of_event_id" <> "id"',
)
@Check(
  'CHK_production_events_failure_severity',
  `"failure_severity" IS NULL OR "failure_severity" IN ('critical', 'degraded', 'incipient')`,
)
@Check(
  'CHK_production_events_verification',
  '("verified_by" IS NULL) = ("verified_at" IS NULL) AND ("validated_by" IS NULL) = ("validated_at" IS NULL)',
)
@Check(
  'CHK_production_events_disposition_class',
  `"disposition_class" IS NULL OR ("physical_type" = 'quality_loss' AND "disposition_class" IN ('downgrade', 'scrap', 'rework'))`,
)
@Index('IDX_production_events_tenant_unit_start', [
  'tenantId',
  'unitId',
  'startTime',
])
@Index('IDX_production_events_tenant_asset_start', [
  'tenantId',
  'assetId',
  'startTime',
])
@Index('IDX_production_events_tenant_type_start', [
  'tenantId',
  'physicalType',
  'startTime',
])
// tenant-wide first page, newest first (plan 3.11: 158 ms → 1 ms at 50k events)
@Index('IDX_production_events_tenant_start', ['tenantId', 'startTime', 'id'])
@Index('IDX_production_events_tenant_occurrence', ['tenantId', 'occurrenceId'])
@Index('IDX_production_events_tenant_reason_start', [
  'tenantId',
  'reasonCodeId',
  'startTime',
])
/** SME D13: unverified stops of a unit (period panels, bulk verify of a shift) */
@Index(
  'IDX_production_events_unverified_stops',
  ['tenantId', 'unitId', 'startTime'],
  {
    where: `"physical_type" = 'downtime' AND "verified_at" IS NULL`,
  },
)
/** UX E-7: verified events of the tenant, newest first (`verificationStates=verified`) */
@Index(
  'IDX_production_events_tenant_verified',
  ['tenantId', 'startTime', 'id'],
  { where: `"verified_at" IS NOT NULL` },
)
/** UX E-1: duration sort key, running events as the longest (expression index, migration-owned) */
@Index('IDX_production_events_tenant_duration', { synchronize: false })
@Index('IDX_production_events_open_by_unit', ['tenantId', 'unitId'], {
  where: '"end_time" IS NULL',
})
/** Declared mode: a unit's live production loss events by start (the declared ledger and duplicate check) */
@Index('IDX_production_events_declared', ['tenantId', 'unitId', 'startTime'], {
  where: `"declared_figures" IS NOT NULL AND "retracted_at" IS NULL`,
})
/** I10: a unit's live declared losses by production date (the declared ledger by day) */
@Index(
  'IDX_production_events_declared_day',
  ['tenantId', 'unitId', 'productionDate'],
  { where: `"declared_figures" IS NOT NULL AND "retracted_at" IS NULL` },
)
/** Open events oldest first: the RCA open-event sweep and long open stop reminders (item 6) */
@Index('IDX_production_events_open_start', ['startTime', 'id'], {
  where: `"end_time" IS NULL AND "physical_state" = 'open'`,
})
/** Item 6: closed uncoded stops of the tenant by end time (uncoded backlog reminders) */
@Index('IDX_production_events_uncoded_stops', ['tenantId', 'endTime'], {
  where: `"physical_type" = 'downtime' AND "coding_state" = 'uncoded' AND "physical_state" = 'closed'`,
})
/** GiST over (unit_id, tstzrange(start, end)) for the period loaders' overlap lookups (DB-01, migration-owned). */
@Index('IDX_production_events_unit_span', { synchronize: false })
/** Foreign keys referenced by deletes of plans, codes and RCA cases (DB-10); NULLs are not indexed. */

@Index('IDX_production_events_plan', ['planId'], {
  where: '"plan_id" IS NOT NULL',
})
@Index('IDX_production_events_impact_code', ['impactCodeId'], {
  where: '"impact_code_id" IS NOT NULL',
})
@Index('IDX_production_events_oee_code', ['oeeCodeId'], {
  where: '"oee_code_id" IS NOT NULL',
})
@Index('IDX_production_events_rca', ['rcaId'], {
  where: '"rca_id" IS NOT NULL',
})
/** SME E6: output measurements of a lot (stream-run lots), looked up by the actuals of the lot's periods */
@Index('IDX_production_events_lot', ['tenantId', 'lotCode'], {
  where: '"lot_code" IS NOT NULL',
})
/** Connector ingest finds the event of a source record by its source id (PI WebId, MQTT event_id). */
@Index('IDX_production_events_tenant_event_id', ['tenantId', 'eventId'], {
  where: '"event_id" IS NOT NULL',
})
/** P3-2 / I03: a gateway event is found by its connection and id (two sites never collide) */
@Index(
  'IDX_production_events_source_identity',
  ['tenantId', 'sourceConnectionId', 'eventId'],
  { where: '"source_connection_id" IS NOT NULL' },
)
@Check(
  'CHK_production_events_source_event_revision',
  '"source_event_revision" >= 1',
)
@Index('IDX_production_events_reason_code_id', ['reasonCodeId'])
@Index('IDX_production_events_asset_id', ['assetId'])
export class ProductionEvent {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'event_id', type: 'varchar', length: 255, nullable: true })
  eventId: string;

  @Column({ name: 'plan_id', type: 'uuid', nullable: true })
  planId: string;

  @ManyToOne(() => ProductionPlan)
  @JoinColumn({ name: 'plan_id' })
  plan: ProductionPlan;

  @Column({ name: 'unit_id', type: 'uuid' })
  unitId: string;

  @ManyToOne(() => Unit)
  @JoinColumn({ name: 'unit_id' })
  unit: Unit;

  @Column({ name: 'asset_id', type: 'uuid', nullable: true })
  assetId: string;

  @ManyToOne(() => Asset)
  @JoinColumn({ name: 'asset_id' })
  asset: Asset;

  /** SME D3: unit whose failure caused this stop (starved / blocked by another unit); null = this unit */
  @Index('IDX_production_events_origin_unit', {
    where: '"origin_unit_id" IS NOT NULL',
  })
  @Column({ name: 'origin_unit_id', type: 'uuid', nullable: true })
  originUnitId: string | null;

  @ManyToOne(() => Unit, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'origin_unit_id',
    foreignKeyConstraintName: 'FK_production_events_origin_unit',
  })
  originUnit?: Unit;

  /** LA-08: product before a grade transition (set with `toProductId` on `grade_transition` events only) */
  @Index('IDX_production_events_from_product', {
    where: '"from_product_id" IS NOT NULL',
  })
  @Column({ name: 'from_product_id', type: 'uuid', nullable: true })
  fromProductId: string | null;

  @ManyToOne(() => Product, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'from_product_id',
    foreignKeyConstraintName: 'FK_production_events_from_product',
  })
  fromProduct?: Product;

  /** LA-08: product after a grade transition */
  @Index('IDX_production_events_to_product', {
    where: '"to_product_id" IS NOT NULL',
  })
  @Column({ name: 'to_product_id', type: 'uuid', nullable: true })
  toProductId: string | null;

  @ManyToOne(() => Product, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'to_product_id',
    foreignKeyConstraintName: 'FK_production_events_to_product',
  })
  toProduct?: Product;

  /** SME E1: catalyst family of a grade transition (transition-standard key); null = not recorded */
  @Column({
    name: 'catalyst_family',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  catalystFamily: string | null;

  /** SME E1: operating mode of a grade transition; null = the production context's (profile) mode */
  @Column({
    name: 'operating_mode',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  operatingMode: string | null;

  /** SME E6: the stream (train / line) the event happened on; null = the whole unit */
  @Column({ name: 'stream_code', type: 'varchar', length: 64, nullable: true })
  streamCode: string | null;

  /** SME E6: the production lot an output measurement belongs to (keeps the grade it was made as) */
  @Column({ name: 'lot_code', type: 'varchar', length: 64, nullable: true })
  lotCode: string | null;

  /** SME Q10: the stop a ramp-up / startup-quality event recovers from (its loss is charged to that stop) */
  @Index('IDX_production_events_recovery_of', {
    where: '"recovery_of_event_id" IS NOT NULL',
  })
  @Column({ name: 'recovery_of_event_id', type: 'uuid', nullable: true })
  recoveryOfEventId: string | null;

  @ManyToOne(() => ProductionEvent, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'recovery_of_event_id',
    foreignKeyConstraintName: 'FK_production_events_recovery_of',
  })
  recoveryOf?: ProductionEvent;

  /** SME D4: approved end of a planned stop's window (frozen before the work); time after it is overrun */
  @Column({ name: 'planned_end_time', type: 'timestamptz', nullable: true })
  plannedEndTime: Date | null;

  /** SME D3: asset whose failure caused this stop, when known */
  @Index('IDX_production_events_origin_asset', {
    where: '"origin_asset_id" IS NOT NULL',
  })
  @Column({ name: 'origin_asset_id', type: 'uuid', nullable: true })
  originAssetId: string | null;

  @ManyToOne(() => Asset, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'origin_asset_id',
    foreignKeyConstraintName: 'FK_production_events_origin_asset',
  })
  originAsset?: Asset;

  @Column({ name: 'impact_code_id', type: 'uuid', nullable: true })
  impactCodeId: string;

  @ManyToOne(() => ImpactCode)
  @JoinColumn({ name: 'impact_code_id' })
  impactCode: ImpactCode;

  @Column({ name: 'oee_code_id', type: 'uuid', nullable: true })
  oeeCodeId: string;

  @ManyToOne(() => OEECode)
  @JoinColumn({ name: 'oee_code_id' })
  oeeCode: OEECode;

  @Column({ name: 'description', type: 'text', nullable: true })
  description?: string;

  /** Owner decision 2026-10-30: the coder's free-text note beside the reason code(s); never a reason itself */
  @Column({ name: 'coding_note', type: 'text', nullable: true })
  codingNote?: string | null;

  @Column({ name: 'start_time', type: 'timestamptz' })
  startTime: Date;

  @Column({ name: 'end_time', type: 'timestamptz', nullable: true })
  endTime?: Date;

  /** I10: the production date, written by the trigger `trg_production_events_day` (never by the app) */
  @Column({
    name: 'production_date',
    type: 'date',
    nullable: true,
    insert: false,
    update: false,
  })
  productionDate: string | null;

  /** I10: the shift of a declared loss whose window is one shift; null otherwise (trigger-owned) */
  @Column({
    name: 'shift_name',
    type: 'varchar',
    length: 64,
    nullable: true,
    insert: false,
    update: false,
  })
  shiftName: string | null;

  @Column({ name: 'source', type: 'varchar', length: 50, nullable: true })
  source?: string; // Manual, Simulated PI, CMMS

  @Column({
    name: 'quantity',
    type: 'decimal',
    precision: 24,
    scale: 8,
    nullable: true,
  })
  quantity?: number;

  @Column({
    name: 'cost',
    type: 'decimal',
    precision: 24,
    scale: 8,
    nullable: true,
  })
  cost?: number;

  @Column({ name: 'status', type: 'varchar', length: 50, nullable: true })
  status?: string; // Open, Coded, RCA Required, Closed, Investigating, In Progress, Completed, Cancelled

  @Column({ name: 'rca_id', type: 'uuid', nullable: true })
  rcaId: string;

  @ManyToOne(() => RCA, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'rca_id' })
  rca: RCA;

  @Column({ name: 'event_type', type: 'varchar', length: 50, nullable: true })
  eventType?: string; // ProductionLoss, IOW, SOL, APM, FailureWO, ProductionOutput

  @Column({ name: 'parameter', type: 'varchar', length: 255, nullable: true })
  parameter?: string;

  @Column({
    name: 'value',
    type: 'decimal',
    precision: 15,
    scale: 4,
    nullable: true,
  })
  value?: number;

  @Column({
    name: 'limit_value',
    type: 'decimal',
    precision: 10,
    scale: 2,
    nullable: true,
  })
  limit?: number;

  @Column({ name: 'limit_type', type: 'varchar', length: 10, nullable: true })
  limitType?: string; // High, Low

  @Column({ name: 'breach_duration', type: 'int', nullable: true })
  breachDuration?: number;

  @Column({ name: 'sol_type', type: 'varchar', length: 50, nullable: true })
  solType?: string; // Safety, Operational

  @Column({ name: 'apm_type', type: 'varchar', length: 100, nullable: true })
  apmType?: string;

  @Column({ name: 'severity', type: 'varchar', length: 50, nullable: true })
  severity?: string; // Low, Medium, High, Critical

  @Column({ name: 'recommended_action', type: 'text', nullable: true })
  recommendedAction?: string;

  @Column({
    name: 'work_order_id',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  workOrderId?: string;

  @Column({
    name: 'failure_mode',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  failureMode?: string;

  /** SME D8: `critical` / `degraded` count as functional failures, `incipient` does not; null = pending */
  @Column({
    name: 'failure_severity',
    type: 'varchar',
    length: 16,
    nullable: true,
  })
  failureSeverity: string | null;

  /** SME E3: disposition of the tonnes a quality_loss event explains (downgrade / scrap / rework) */
  @Column({
    name: 'disposition_class',
    type: 'varchar',
    length: 32,
    nullable: true,
  })
  dispositionClass: string | null;

  /** SME D11 (ISO 14224): maintainable item, e.g. mechanical seal */
  @Column({
    name: 'maintainable_item',
    type: 'varchar',
    length: 100,
    nullable: true,
  })
  maintainableItem: string | null;

  /** SME D11 (ISO 14224): failure mechanism, e.g. wear */
  @Column({
    name: 'failure_mechanism',
    type: 'varchar',
    length: 100,
    nullable: true,
  })
  failureMechanism: string | null;

  /** SME D11 (ISO 14224): failure cause, e.g. inadequate flush */
  @Column({
    name: 'failure_cause',
    type: 'varchar',
    length: 100,
    nullable: true,
  })
  failureCause: string | null;

  /** SME D11 (ISO 14224): how the failure was detected, e.g. inspection */
  @Column({
    name: 'detection_method',
    type: 'varchar',
    length: 100,
    nullable: true,
  })
  detectionMethod: string | null;

  /**
   * SME D12: no specific reason is known yet and the stop is explicitly under investigation (satisfies the
   * per-stop rule of the submission gate, never the coded-time target)
   */
  @Column({ name: 'investigation_pending', type: 'boolean', default: false })
  investigationPending: boolean;

  /** SME D13 stage 2: the supervisor who verified the coding, and when (cleared when the coding changes) */
  @Column({ name: 'verified_by', type: 'uuid', nullable: true })
  verifiedBy: string | null;

  @Column({ name: 'verified_at', type: 'timestamptz', nullable: true })
  verifiedAt: Date | null;

  /** SME D13 stage 3: maintenance validated the technical failure detail (cleared when that detail changes) */
  @Column({ name: 'validated_by', type: 'uuid', nullable: true })
  validatedBy: string | null;

  @Column({ name: 'validated_at', type: 'timestamptz', nullable: true })
  validatedAt: Date | null;

  @Column({
    name: 'defective_quantity',
    type: 'decimal',
    precision: 10,
    scale: 2,
    nullable: true,
  })
  defectiveQuantity?: number;

  @Column({ name: 'shift', type: 'varchar', length: 50, nullable: true })
  shift?: string;

  @Column({ name: 'crew', type: 'varchar', length: 100, nullable: true })
  crew?: string;

  @Column({ name: 'audit_trail', type: 'text', nullable: true })
  auditTrail?: string;

  @Column({
    name: 'loss_category',
    type: 'varchar',
    length: 100,
    nullable: true,
  })
  lossCategory?: string;

  @Column({
    name: 'operator_name',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  operatorName?: string;

  @Column({ name: 'reason_code_id', type: 'uuid', nullable: true })
  reasonCodeId?: string;

  /**
   * D-T5: the reasons the stop is split across (`[{reasonCodeId, weight}]`, 8-place weights adding up to
   * 1, the largest first and equal to `reasonCodeId`); null = `reasonCodeId` alone
   */
  @Column({ name: 'reason_weights', type: 'jsonb', nullable: true })
  reasonWeights?: ReasonWeight[] | null;

  /** declared mode: the OT-declared planned / actual / shortfall of a `production_loss` event; its quantity is the shortfall */
  @Column({ name: 'declared_figures', type: 'jsonb', nullable: true })
  declaredFigures?: DeclaredFigures | null;

  @ManyToOne(() => ReasonCode)
  @JoinColumn({ name: 'reason_code_id' })
  reasonCode?: ReasonCode;

  @Column({
    name: 'duration',
    type: 'decimal',
    precision: 10,
    scale: 2,
    nullable: true,
  })
  duration?: number;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: true })
  tenantId?: string;

  @ManyToOne(() => Tenant)
  @JoinColumn({ name: 'tenant_id' })
  tenant?: Tenant;

  @Column({
    name: 'organization_id',
    type: 'varchar',
    length: 36,
    nullable: true,
  })
  organizationId?: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  /** Optimistic concurrency for v2 (`ETag` / `If-Match`, 412 on stale). */
  @VersionColumn({ name: 'row_version', default: 1 })
  rowVersion: number;

  // --- Interval model and classifications (plan 1.1, spec §3.2/§3.3, DT11) ---

  @Column({
    name: 'duration_seconds',
    type: 'numeric',
    precision: 18,
    scale: 3,
    nullable: true,
    generatedType: 'STORED',
    asExpression: DURATION_SECONDS_EXPRESSION,
    insert: false,
    update: false,
  })
  durationSeconds?: number | null;

  @Column({
    name: 'physical_type',
    type: 'enum',
    enum: PHYSICAL_TYPES,
    enumName: 'production_event_physical_type',
    default: 'advisory',
  })
  physicalType: PhysicalType;

  @Column({
    name: 'schedule_class',
    type: 'enum',
    enum: SCHEDULE_CLASSES,
    enumName: 'production_event_schedule_class',
    default: 'unknown',
  })
  scheduleClass: ScheduleClass;

  @Column({
    name: 'oee_component',
    type: 'enum',
    enum: OEE_COMPONENTS,
    enumName: 'production_event_oee_component',
    default: 'none',
  })
  oeeComponent: OeeComponent;

  @Column({
    name: 'impact_mode',
    type: 'enum',
    enum: IMPACT_MODES,
    enumName: 'production_event_impact_mode',
    default: 'none',
  })
  impactMode: ImpactMode;

  /** 0..1 share of capacity lost when `impact_mode = fractional` */
  @Column({
    name: 'impact_fraction',
    type: 'numeric',
    precision: 9,
    scale: 8,
    nullable: true,
  })
  impactFraction?: number | null;

  /**
   * Plan 1.10: where the impact comes from — `stated` by a person or source (the manual override), the
   * `default` (downtime stops the unit), a `unit_rule` or a `standby_takeover` (`event_impacts` has the evidence)
   */
  @Column({
    name: 'impact_basis',
    type: 'varchar',
    length: 24,
    default: 'default',
  })
  impactBasis: ImpactBasis;

  @Column({
    name: 'physical_state',
    type: 'enum',
    enum: PHYSICAL_STATES,
    enumName: 'production_event_physical_state',
    default: 'open',
  })
  physicalState: PhysicalState;

  @Column({
    name: 'coding_state',
    type: 'enum',
    enum: CODING_STATES,
    enumName: 'production_event_coding_state',
    default: 'uncoded',
  })
  codingState: CodingState;

  @Column({
    name: 'rca_state',
    type: 'enum',
    enum: RCA_STATES,
    enumName: 'production_event_rca_state',
    default: 'none',
  })
  rcaState: RcaState;

  @Column({
    name: 'source_kind',
    type: 'enum',
    enum: SOURCE_KINDS,
    enumName: 'production_event_source_kind',
    default: 'manual',
  })
  sourceKind: SourceKind;

  @Column({ name: 'quantity_uom', type: 'varchar', length: 32, nullable: true })
  quantityUom?: string | null;

  /** Stable business id across revisions (1.2); equals `id` for rows created before revisions exist. */
  @Column({ name: 'canonical_id', type: 'uuid', nullable: true })
  canonicalId?: string | null;

  /** Pre-1.1 `duration` value, kept for audit (MIG §18.2 "mixed duration units"). */
  @Column({
    name: 'legacy_duration',
    type: 'numeric',
    precision: 10,
    scale: 2,
    nullable: true,
  })
  legacyDuration?: number | null;

  /** Unit the legacy duration was assumed to be in ('min'), or null when unknown and flagged for review. */
  @Column({
    name: 'legacy_duration_unit_assumed',
    type: 'varchar',
    length: 8,
    nullable: true,
  })
  legacyDurationUnitAssumed?: string | null;

  /** Raw PI open-frame sentinel (9999-12-31) replaced by a null end (B6). */
  @Column({ name: 'legacy_end_sentinel', type: 'timestamptz', nullable: true })
  legacyEndSentinel?: Date | null;

  // --- Revisions and source ownership (plan 1.2, ING01/ING06) ---

  /** `event_revisions.revision` of the latest source revision; 0 when the source never spoke */
  @Column({ name: 'current_source_revision', type: 'int', default: 0 })
  currentSourceRevision: number;

  @Column({ name: 'current_coding_revision', type: 'int', default: 0 })
  currentCodingRevision: number;

  @Column({ name: 'retracted_at', type: 'timestamptz', nullable: true })
  retractedAt?: Date | null;

  /** identical source deliveries absorbed without a revision (ING01) */
  @Column({ name: 'duplicate_deliveries', type: 'int', default: 0 })
  duplicateDeliveries: number;

  /** P3-2: the intake connection that delivers this event (null for manual events and pre-P3 PI events) */
  @Column({ name: 'source_connection_id', type: 'uuid', nullable: true })
  sourceConnectionId?: string | null;

  /** typed by its id only: the connection's `Record<string, unknown>` config breaks TypeORM's deep-partial types */
  @ManyToOne(() => IntegrationConnection, { onDelete: 'SET NULL' })
  @JoinColumn({
    name: 'source_connection_id',
    foreignKeyConstraintName: 'FK_production_events_source_connection',
  })
  sourceConnection?: Pick<IntegrationConnection, 'id'>;

  /** P3-2: the gateway's own `event_revision` last applied (not `current_source_revision`, our revision counter) */
  @Column({ name: 'source_event_revision', type: 'int', nullable: true })
  sourceEventRevision?: number | null;

  /** P3-2: content hash of that revision (every field except `published_at`, 06 §4.3) */
  @Column({ name: 'source_content_hash', type: 'text', nullable: true })
  sourceContentHash?: string | null;

  /** field → `event_coding.revision` that overrode the source value */
  @Column({ name: 'user_overrides', type: 'jsonb', default: () => "'{}'" })
  userOverrides: Record<string, number>;

  /** where each code-driven classification came from (code rule, code default, user; plan 1.3) */
  @Column({ name: 'classification_basis', type: 'jsonb', nullable: true })
  classificationBasis?: ClassificationBasis | null;

  // --- Event operations (plan 1.4, DT09) ---

  /** physical stop occurrence (KPI06); split children share it. A trigger sets it to `id` when absent. */
  @Column({ name: 'occurrence_id', type: 'uuid' })
  occurrenceId: string;

  /** the event a merge replaced this one with; null for split parents (two children) */
  @Column({ name: 'superseded_by_event_id', type: 'uuid', nullable: true })
  supersededByEventId?: string | null;
}
