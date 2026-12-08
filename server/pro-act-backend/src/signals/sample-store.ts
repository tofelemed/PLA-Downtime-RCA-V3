import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { DataSource, EntityManager } from 'typeorm';
import { SampleQualityValue } from './entities/measurement-sample.entity';

/** One sample to store (identity: signal + observed time + source revision). */
export interface NewSample {
  tenantId: string;
  signalId: string;
  observedAt: Date;
  value: string | null;
  stateName: string | null;
  stateValue: number | null;
  quality: SampleQualityValue;
  qualityFlags: string[] | null;
  rawId: string;
  rawReceivedAt: Date;
  sourceRevision: string;
}

/** One summary to store (identity: signal + period + source revision). */
export interface NewSummary {
  tenantId: string;
  signalId: string;
  periodStart: Date;
  periodEnd: Date;
  total: string | null;
  timebase: string;
  quality: SampleQualityValue;
  rawId: string;
  rawReceivedAt: Date;
  sourceRevision: string;
}

/** A stored sample as the engine and the preview read it (latest revision per timestamp). */
export interface StoredSample {
  observedAt: Date;
  value: string | null;
  stateName: string | null;
  quality: SampleQualityValue;
  sourceRevision: string;
  revisions: number;
}

const INSERT_SAMPLES = `WITH inserted AS (
  INSERT INTO "measurement_samples" ("id", "observed_at", "tenant_id", "signal_id", "value", "state_name",
         "state_value", "quality", "quality_flags", "raw_id", "raw_received_at", "source_revision")
  SELECT uuid_generate_v4(), s."observed_at", s."tenant_id", s."signal_id", s."value"::numeric, s."state_name",
         s."state_value", s."quality"::measurement_sample_quality, s."quality_flags"::jsonb, s."raw_id",
         s."raw_received_at", s."source_revision"
    FROM unnest($1::timestamptz[], $2::uuid[], $3::uuid[], $4::text[], $5::text[], $6::int[], $7::text[],
                $8::text[], $9::uuid[], $10::timestamptz[], $11::text[])
      AS s("observed_at", "tenant_id", "signal_id", "value", "state_name", "state_value", "quality",
           "quality_flags", "raw_id", "raw_received_at", "source_revision")
  ON CONFLICT ("signal_id", "observed_at", "source_revision") DO NOTHING RETURNING 1)
SELECT count(*)::int AS "inserted" FROM inserted`;

/** The eleven column arrays of `INSERT_SAMPLES`, in its parameter order (instants as ISO text). */
function sampleColumns(rows: readonly NewSample[]): unknown[] {
  const column = <T>(read: (row: NewSample) => T): T[] => rows.map(read);
  return [
    column((row) => row.observedAt.toISOString()),
    column((row) => row.tenantId),
    column((row) => row.signalId),
    column((row) => row.value),
    column((row) => row.stateName),
    column((row) => row.stateValue),
    column((row) => row.quality),
    column((row) =>
      row.qualityFlags ? JSON.stringify(row.qualityFlags) : null,
    ),
    column((row) => row.rawId),
    column((row) => row.rawReceivedAt.toISOString()),
    column((row) => row.sourceRevision),
  ];
}

function byIdentity(a: NewSample, b: NewSample): number {
  return (
    a.signalId.localeCompare(b.signalId) ||
    a.observedAt.getTime() - b.observedAt.getTime() ||
    a.sourceRevision.localeCompare(b.sourceRevision)
  );
}

/**
 * Writes and reads `measurement_samples` / `signal_summaries` (plan 1.7). Inserts are idempotent on the
 * measurement identity (a re-normalised raw record changes nothing); the monthly partition of a sample is
 * created on first use per process (`measurement_samples_ensure_partition`, migration SignalsAndSamples).
 * Values travel as text so `numeric(24,8)` is never rounded through a JS number.
 */
@Injectable()
export class SampleStore {
  private readonly ensured = new Set<string>();

  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  /** Stores the sample; false when that revision of signal + time was already stored. */
  async insertSample(sample: NewSample): Promise<boolean> {
    await this.ensurePartition(sample.observedAt);
    const rows: Array<{ id: string }> = await this.dataSource.query(
      `INSERT INTO "measurement_samples" ("id", "observed_at", "tenant_id", "signal_id", "value", "state_name",
              "state_value", "quality", "quality_flags", "raw_id", "raw_received_at", "source_revision")
       VALUES ($1, $2, $3, $4, $5::numeric, $6, $7, $8::measurement_sample_quality, $9::jsonb, $10, $11, $12)
       ON CONFLICT ("signal_id", "observed_at", "source_revision") DO NOTHING RETURNING "id"`,
      [
        randomUUID(),
        sample.observedAt,
        sample.tenantId,
        sample.signalId,
        sample.value,
        sample.stateName,
        sample.stateValue,
        sample.quality,
        sample.qualityFlags ? JSON.stringify(sample.qualityFlags) : null,
        sample.rawId,
        sample.rawReceivedAt,
        sample.sourceRevision,
      ],
    );
    return rows.length > 0;
  }

  /**
   * Stores many samples in one statement (`INSERT … SELECT FROM unnest(…) ON CONFLICT DO NOTHING`) in the caller's
   * transaction; returns how many were new (a stored revision of signal + time is skipped). The month partitions
   * are ensured first on their own connection: call it before that transaction writes `measurement_samples`, so a
   * partition is never created while the transaction holds the table. Rows go in key order (no lock-order cycle
   * between two overlapping batches).
   */
  async insertSamples(
    manager: EntityManager,
    rows: NewSample[],
  ): Promise<number> {
    if (rows.length === 0) return 0;
    const months = new Map(
      rows.map((row) => [row.observedAt.toISOString().slice(0, 7), row]),
    );
    for (const row of months.values())
      await this.ensurePartition(row.observedAt);
    const [result] = await manager.query<Array<{ inserted: number }>>(
      INSERT_SAMPLES,
      sampleColumns([...rows].sort(byIdentity)),
    );
    return result.inserted;
  }

  async insertSummary(summary: NewSummary): Promise<boolean> {
    const rows: Array<{ id: string }> = await this.dataSource.query(
      `INSERT INTO "signal_summaries" ("tenant_id", "signal_id", "period_start", "period_end", "total",
              "summary_type", "calculation_basis", "timebase", "quality", "raw_id", "raw_received_at", "source_revision")
       VALUES ($1, $2, $3, $4, $5::numeric, 'Total', 'TimeWeighted', $6, $7::measurement_sample_quality, $8, $9, $10)
       ON CONFLICT ("signal_id", "period_start", "period_end", "source_revision") DO NOTHING RETURNING "id"`,
      [
        summary.tenantId,
        summary.signalId,
        summary.periodStart,
        summary.periodEnd,
        summary.total,
        summary.timebase,
        summary.quality,
        summary.rawId,
        summary.rawReceivedAt,
        summary.sourceRevision,
      ],
    );
    return rows.length > 0;
  }

  /**
   * Latest revision of every sample of `signalId` in `[from, to]`, oldest first, at most `limit` rows
   * (the caller asks for one more to detect truncation).
   */
  async latestSamples(
    manager: EntityManager,
    query: {
      tenantId: string;
      signalId: string;
      from: Date;
      to: Date;
      limit: number;
    },
  ): Promise<StoredSample[]> {
    return this.samplesPage(manager, { ...query, after: null });
  }

  /**
   * One keyset page (5.13a, I08): the latest revision of each sample of `signalId` in `[from, to]` observed after
   * `after` (null = from `from`), oldest first, at most `limit` rows. The next page starts after the last row's
   * instant.
   */
  async samplesPage(
    manager: EntityManager,
    query: {
      tenantId: string;
      signalId: string;
      after: Date | null;
      from: Date;
      to: Date;
      limit: number;
    },
  ): Promise<StoredSample[]> {
    const rows: Array<Record<string, unknown>> = await manager.query(
      `SELECT DISTINCT ON ("observed_at") "observed_at", "value"::text AS "value", "state_name", "quality",
              "source_revision", count(*) OVER (PARTITION BY "observed_at")::int AS "revisions"
         FROM "measurement_samples"
        WHERE "tenant_id" = $1 AND "signal_id" = $2 AND "observed_at" >= $3 AND "observed_at" <= $4
          AND ($6::timestamptz IS NULL OR "observed_at" > $6::timestamptz)
        ORDER BY "observed_at", "inserted_at" DESC, "id" DESC
        LIMIT $5`,
      [
        query.tenantId,
        query.signalId,
        query.from,
        query.to,
        query.limit,
        query.after,
      ],
    );
    return rows.map((row) => ({
      observedAt: new Date(row.observed_at as string),
      value: (row.value as string | null) ?? null,
      stateName: (row.state_name as string | null) ?? null,
      quality: row.quality as SampleQualityValue,
      sourceRevision: row.source_revision as string,
      revisions: row.revisions as number,
    }));
  }

  /** Makes sure the month partition holding `at` exists (one query per process and month). */
  async ensurePartition(at: Date): Promise<void> {
    const month = at.toISOString().slice(0, 7);
    if (this.ensured.has(month)) return;
    await this.dataSource.query(
      `SELECT "measurement_samples_ensure_partition"($1::timestamptz)`,
      [at],
    );
    this.ensured.add(month);
  }
}
