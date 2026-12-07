import { Column, Entity, Index, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { TenantScopedEntity } from '../../common/entities/tenant-scoped.entity';
import {
  PeriodFinding,
  SourceSegment,
} from '../../domain/actuals/period/period-actuals.types';
import { ProductionPeriod } from './production-period.entity';

/** An observed interval of a stored signal candidate (ISO instants). */
export interface StoredInterval {
  start: string;
  end: string;
}

/**
 * P3 3.8b (I13, F2): what one counter / rate signal said about one product slice of a period (every signal of a
 * policy source group, over the slice window and each SME E7 boundary lag of the hierarchy; P3 fix wave), written
 * with every sample-based actuals run. Samples expire after `SAMPLE_RETENTION_DAYS`; a period that
 * ended before the sample horizon is recomputed from these rows, so a restatement never needs an expired
 * sample. Quantities are exact decimals (read back as text).
 */
@Entity('period_signal_summaries')
@Unique('UQ_period_signal_summaries_slice_signal_lag', [
  'tenantId',
  'sliceId',
  'signalId',
  'lagSeconds',
])
@Index('IDX_period_signal_summaries_period', ['periodId'])
export class PeriodSignalSummary extends TenantScopedEntity {
  @Column({ name: 'period_id', type: 'uuid' })
  periodId: string;

  @ManyToOne(() => ProductionPeriod, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'period_id',
    foreignKeyConstraintName: 'FK_period_signal_summaries_period',
  })
  period?: ProductionPeriod;

  @Column({ name: 'slice_id', type: 'uuid' })
  sliceId: string;

  @Column({ name: 'signal_id', type: 'uuid' })
  signalId: string;

  /** 0 = the slice window; else the boundary lag the window was shifted by (observed time in the shifted window) */
  @Column({ name: 'lag_seconds', type: 'int', default: 0 })
  lagSeconds: number;

  /** the candidate's label as computed (null on rows stored before labels were kept) */
  @Column({ name: 'label', type: 'varchar', length: 128, nullable: true })
  label: string | null;

  @Column({ name: 'source', type: 'varchar', length: 32 })
  source: string;

  @Column({ name: 'method', type: 'varchar', length: 32 })
  method: string;

  @Column({ name: 'quantity', type: 'numeric', nullable: true })
  quantity: string | null;

  @Column({ name: 'measured', type: 'numeric' })
  measured: string;

  @Column({ name: 'estimated', type: 'numeric' })
  estimated: string;

  @Column({ name: 'uom', type: 'varchar', length: 32, nullable: true })
  uom: string | null;

  @Column({ name: 'available', type: 'boolean' })
  available: boolean;

  @Column({ name: 'observed', type: 'jsonb' })
  observed: StoredInterval[];

  @Column({ name: 'segments', type: 'jsonb' })
  segments: SourceSegment[];

  @Column({ name: 'findings', type: 'jsonb' })
  findings: PeriodFinding[];

  @Column({ name: 'computed_from_samples', type: 'int' })
  computedFromSamples: number;

  @Column({ name: 'computed_at', type: 'timestamptz' })
  computedAt: Date;
}
