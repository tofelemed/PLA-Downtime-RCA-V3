import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
import { RetentionPolicy } from './retention-policy';

const DAY_MS = 86_400_000;

export interface RetentionResult {
  requestLog: number;
  auditTrail: number;
  rawPartitions: string[];
  samplePartitions: string[];
  /** `raw_identities` rows pruned with the raw window */
  rawIdentities: number;
  /** `source_objects` rows pruned with the raw window */
  sourceObjects: number;
}

/** Served by `IDX_audit_logs_timestamp`; oldest first, one batch per statement (short locks). */
const REQUEST_LOG_BATCH = `DELETE FROM "audit_logs" WHERE "id" IN (
  SELECT "id" FROM "audit_logs" WHERE "timestamp" < $1 ORDER BY "timestamp" LIMIT $2)`;

/** Served by `IDX_audit_log_at`; the append-only trigger lets only rows older than the cutoff go. */
const AUDIT_TRAIL_BATCH = `DELETE FROM "audit_log" WHERE "id" IN (
  SELECT "id" FROM "audit_log" WHERE "at" < $1 ORDER BY "at" LIMIT $2)`;

/** Served by `IDX_raw_identities_received_at`; the delivery identity of a raw row that is gone (P3 3.8a). */
const RAW_IDENTITY_BATCH = `DELETE FROM "raw_identities" WHERE ("tenant_id", "connection_id", "message_id") IN (
  SELECT "tenant_id", "connection_id", "message_id" FROM "raw_identities"
   WHERE "received_at" < $1 ORDER BY "received_at" LIMIT $2)`;

/**
 * Open quarantine rows whose raw message is gone can no longer be replayed (06 §4.1): irrecoverable, with the reason.
 * Few rows; the open-row filter keeps each batch small.
 */
const EXPIRED_EXCEPTION_BATCH = `UPDATE "ingestion_exceptions"
   SET "state" = 'irrecoverable', "detail" = "detail" || jsonb_build_object('reason', $3::text),
       "updated_at" = now(), "row_version" = "row_version" + 1
 WHERE "id" IN (SELECT "id" FROM "ingestion_exceptions"
   WHERE "state" = 'open' AND "raw_received_at" < $1 ORDER BY "raw_received_at" LIMIT $2)`;

export const RAW_EXPIRED_REASON = 'raw message expired (RAW_RETENTION_DAYS)';

/**
 * Served by `IDX_source_objects_last_seen`: a source identity not seen within the raw window. Ordering survives it,
 * since the gateway compares against the revision and hash stored on the event (migration
 * ProductionEventSourceIdentity).
 */
const SOURCE_OBJECT_BATCH = `DELETE FROM "source_objects" WHERE "id" IN (
  SELECT "id" FROM "source_objects" WHERE "last_seen" < $1 ORDER BY "last_seen" LIMIT $2)`;

/**
 * Range partitions of the parent table `$2` whose upper bound (exclusive) is at or before the cutoff `$1`.
 * A DEFAULT partition has no `TO (...)` bound, so it never matches; the current month's upper bound lies
 * after now (and so after every cutoff), so it never matches either.
 */
const OLD_PARTITIONS = `SELECT "name" FROM (
  SELECT c."relname" AS "name",
         (regexp_match(pg_get_expr(c."relpartbound", c."oid"), 'TO \\(''([^'']+)''\\)'))[1]::timestamptz AS "upper"
    FROM pg_inherits i JOIN pg_class c ON c."oid" = i."inhrelid"
   WHERE i."inhparent" = $2::regclass) p
 WHERE p."upper" <= $1 ORDER BY p."upper"`;

/**
 * A monthly partition family: the parent and the only child names the job may drop. Names are
 * unqualified and resolve through the session `search_path` (`public` in development, `DB_SCHEMA` in
 * production), the same schema the partitions were created in.
 */
interface PartitionFamily {
  parent: string;
  name: RegExp;
}

/** UTC-day partitions since P3 3.8a; the monthly ones created before stay until they age out. */
const RAW_OBSERVATIONS: PartitionFamily = {
  parent: '"raw_observations"',
  name: /^raw_observations_(y\d{4}m\d{2}|d\d{8})$/,
};

/** Monthly by `observed_at` (`measurement_samples_ensure_partition`, migration SignalsAndSamples). */
const MEASUREMENT_SAMPLES: PartitionFamily = {
  parent: '"measurement_samples"',
  name: /^measurement_samples_y\d{4}m\d{2}$/,
};

/**
 * DB-07: deletes what is older than the configured windows (`RetentionPolicy`; null = keep). The request
 * log and the audit trail go in batches; raw observations go by whole daily (or older monthly) partition and
 * signal samples by whole monthly partition (DROP TABLE, no row deletes, no bloat, no row trigger), never one
 * holding a row newer than the cutoff. With the raw window, the delivery identities and the source objects older
 * than the cutoff go too, in batches, and open quarantine rows of an expired raw message become irrecoverable
 * (P3 3.8a, I16). Nothing references raw rows or samples by foreign key; samples and summaries keep their
 * `raw_id` as provenance, and summaries outlive the samples they were computed from.
 */
@Injectable()
export class DataRetentionService {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async apply(now: Date, policy: RetentionPolicy): Promise<RetentionResult> {
    const before = (days: number | null) =>
      days === null ? null : new Date(now.getTime() - days * DAY_MS);
    const requestLog = before(policy.requestLogDays);
    const auditTrail = before(policy.auditTrailDays);
    const samples = before(policy.sampleDays);
    return {
      requestLog: requestLog
        ? await this.purgeRequestLog(requestLog, policy.batchSize)
        : 0,
      auditTrail: auditTrail
        ? await this.purgeAuditTrail(auditTrail, policy.batchSize)
        : 0,
      ...(await this.applyRaw(before(policy.rawDays), policy.batchSize)),
      samplePartitions: samples
        ? await this.dropPartitions(MEASUREMENT_SAMPLES, samples)
        : [],
    };
  }

  /** Raw partitions first, then the identities and source objects of the same window. */
  private async applyRaw(
    before: Date | null,
    batchSize: number,
  ): Promise<
    Pick<RetentionResult, 'rawPartitions' | 'rawIdentities' | 'sourceObjects'>
  > {
    if (!before)
      return { rawPartitions: [], rawIdentities: 0, sourceObjects: 0 };
    const rawPartitions = await this.dropPartitions(RAW_OBSERVATIONS, before);
    const rawIdentities = await this.pruneRawIdentities(before, batchSize);
    const sourceObjects = await this.pruneSourceObjects(before, batchSize);
    return { rawPartitions, rawIdentities, sourceObjects };
  }

  /**
   * Deletes the delivery identities received before `before`, oldest first, and marks the open quarantine rows of
   * a raw message received before it irrecoverable (their replay can no longer work). Returns the identities deleted.
   */
  async pruneRawIdentities(before: Date, batchSize: number): Promise<number> {
    await this.drain(
      (manager, limit) =>
        this.deleted(manager, EXPIRED_EXCEPTION_BATCH, [
          before,
          limit,
          RAW_EXPIRED_REASON,
        ]),
      batchSize,
    );
    return this.drain(
      (manager, limit) =>
        this.deleted(manager, RAW_IDENTITY_BATCH, [before, limit]),
      batchSize,
    );
  }

  /** Deletes the source objects last seen before `before`, oldest first; returns how many went. */
  pruneSourceObjects(before: Date, batchSize: number): Promise<number> {
    return this.drain(
      (manager, limit) =>
        this.deleted(manager, SOURCE_OBJECT_BATCH, [before, limit]),
      batchSize,
    );
  }

  private purgeRequestLog(before: Date, batchSize: number): Promise<number> {
    return this.drain(
      (manager, limit) =>
        this.deleted(manager, REQUEST_LOG_BATCH, [before, limit]),
      batchSize,
    );
  }

  /** Each batch in its own transaction that declares the cutoff to the append-only trigger. */
  private purgeAuditTrail(before: Date, batchSize: number): Promise<number> {
    return this.drain(
      (manager, limit) =>
        manager.transaction(async (tx) => {
          await tx.query(
            `SELECT set_config('app.audit_retention_cutoff', $1, true)`,
            [before.toISOString()],
          );
          return this.deleted(tx, AUDIT_TRAIL_BATCH, [before, limit]);
        }),
      batchSize,
    );
  }

  private async dropPartitions(
    family: PartitionFamily,
    before: Date,
  ): Promise<string[]> {
    const rows: Array<{ name: string }> = await this.dataSource.query(
      OLD_PARTITIONS,
      [before, family.parent],
    );
    const dropped: string[] = [];
    for (const { name } of rows) {
      if (!family.name.test(name)) continue;
      await this.dataSource.query(`DROP TABLE "${name}"`);
      dropped.push(name);
    }
    return dropped;
  }

  private async drain(
    batch: (manager: EntityManager, limit: number) => Promise<number>,
    batchSize: number,
  ): Promise<number> {
    let total = 0;
    for (;;) {
      const deleted = await batch(this.dataSource.manager, batchSize);
      total += deleted;
      if (deleted < batchSize) return total;
    }
  }

  private async deleted(
    manager: EntityManager,
    sql: string,
    params: unknown[],
  ): Promise<number> {
    const result = await manager.query<[unknown, number]>(sql, params);
    return result[1] ?? 0;
  }
}
