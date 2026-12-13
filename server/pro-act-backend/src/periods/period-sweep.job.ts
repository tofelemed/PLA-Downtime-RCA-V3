import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
import { appConfig } from '../config/app-config';
import { ShutdownCoordinator } from '../common/scheduling/shutdown-coordinator.service';
import { PeriodMaterializerService } from './period-materializer.service';
import { sourceAuthoritiesInForce } from './source-authorities-in-force';
import { materializeForSweep } from './sweep-materialize';
import { lateWindowsOf } from './late-windows';

const HOUR_MS = 3_600_000;

/**
 * SME D1 / D2: samples of the unit's mapped state signal (from one staleness span before the period to
 * its end) stored after the period's last completed recompute — the state timeline and its coverage KPIs
 * changed. Compared with the recompute's finish, not the actuals run (state samples never change actuals),
 * so an unchanged input hash does not queue the period again.
 */
const LATE_STATE_SAMPLES = `EXISTS (
                SELECT 1 FROM "unit_state_mappings" m JOIN "measurement_samples" s ON s."signal_id" = m."signal_id"
                 WHERE m."tenant_id" = p."tenant_id" AND m."unit_id" = p."unit_id"
                   AND m."effective_from" < p."utc_end" AND (m."effective_to" IS NULL OR m."effective_to" > p."utc_start")
                   AND s."tenant_id" = p."tenant_id"
                   AND s."observed_at" >= p."utc_start"
                       - make_interval(secs => m."expected_interval_seconds" * m."stale_after_intervals" + m."jitter_seconds")
                   AND s."observed_at" < p."utc_end"
                   AND s."inserted_at" > (SELECT max(j."finished_at") FROM "actuals_jobs" j
                                           WHERE j."period_id" = p."id" AND j."kind" = 'recompute' AND j."state" = 'completed'))`;

/**
 * When the period's inputs were last read (P5 review I6): its current run, or a later completed recompute that found
 * the same input hash and kept the run. The job's queue time is used (its read started after it), so a sample stored
 * while that recompute ran queues one more check, and a re-delivered sample that leaves the hash unchanged queues the
 * period once, not on every sweep. Uses IDX_actuals_jobs_period.
 */
const INPUTS_READ_AT = `GREATEST(r."computed_at", COALESCE((SELECT max(j."created_at") FROM "actuals_jobs" j
                   WHERE j."period_id" = p."id" AND j."kind" = 'recompute' AND j."state" = 'completed'), r."computed_at"))`;

/**
 * Worker sweep of plan 2.4 (every 5 min, worker/all roles): materializes periods for shift instances that
 * have started in the last `PERIOD_MATERIALIZE_LOOKBACK_HOURS` (default 48) for every tenant with an
 * approved profile, then queues a recompute for each period that ended at least
 * `ACTUALS_SETTLE_SECONDS` (default 900 = the default max gap) and at most its unit's late data window
 * ago (I12: `lateDataWindowDays` of the approved output `source_authority` version in force, else 45 days;
 * approved days included — their recompute opens a proposal) and either has no actuals run yet, received samples after its
 * inputs were last read (late or corrected archive values; I6: a recompute that kept the run counts as a read), or whose current calculation run measured an open
 * event up to the run instant while the period was running (DT-08: once settled, the stop is measured
 * to the period end), or received state samples of its unit's state mapping after its last recompute
 * (SME D1 / D2). Output-event changes and reliability imports arrive through the outbox instead.
 */
@Injectable()
export class PeriodSweepJob {
  private readonly logger = new Logger(PeriodSweepJob.name);

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly materializer: PeriodMaterializerService,
    private readonly shutdown: ShutdownCoordinator,
  ) {}

  @Cron(CronExpression.EVERY_5_MINUTES)
  async run(): Promise<void> {
    if (this.shutdown.isShuttingDown) return;
    const result = await this.shutdown.track(this.sweep());
    if (result.created + result.queued > 0) {
      this.logger.log(
        `Periods created ${result.created}, recomputes queued ${result.queued}`,
      );
    }
  }

  async sweep(
    now: Date = new Date(),
  ): Promise<{ created: number; queued: number }> {
    const tenants: Array<{ tenant_id: string }> = await this.dataSource.query(
      `SELECT DISTINCT "tenant_id" FROM "production_profiles" WHERE "state" = 'approved'`,
    );
    let created = 0;
    let queued = 0;
    for (const { tenant_id: tenantId } of tenants) {
      if (this.shutdown.isShuttingDown) break;
      created += await this.guarded(tenantId, () =>
        this.materialize(tenantId, now),
      );
      queued += await this.guarded(tenantId, () =>
        this.dataSource.transaction((manager) =>
          this.queueSettled(manager, tenantId, now),
        ),
      );
    }
    return { created, queued };
  }

  /** The step's count; a failure is logged and stops neither the plant's other step nor the next plant. */
  private async guarded(
    tenantId: string,
    step: () => Promise<number>,
  ): Promise<number> {
    try {
      return await step();
    } catch (error: unknown) {
      this.warn(
        tenantId,
        error instanceof Error ? error.message : String(error),
      );
      return 0;
    }
  }

  private warn(tenantId: string, message: string): void {
    this.logger.warn(`Period sweep of tenant ${tenantId} failed: ${message}`);
  }

  private async materialize(tenantId: string, now: Date): Promise<number> {
    const lookback = appConfig().PERIOD_MATERIALIZE_LOOKBACK_HOURS * HOUR_MS;
    const result = await materializeForSweep(
      { dataSource: this.dataSource, materializer: this.materializer },
      {
        tenantId,
        from: new Date(now.getTime() - lookback),
        to: now,
      },
    );
    for (const message of result.refusals) this.warn(tenantId, message);
    for (const { unitId, error } of result.failures)
      this.logger.error(
        `Period sweep of tenant ${tenantId} failed on unit ${unitId}; the other units were swept`,
        error instanceof Error ? error.stack : String(error),
      );
    return result.created;
  }

  /** Queues the settled periods inside their unit's late data window (I12, 5.13b). */
  async queueSettled(
    manager: EntityManager,
    tenantId: string,
    now: Date,
  ): Promise<number> {
    const units = await sourceAuthoritiesInForce(manager, tenantId, now);
    const windows = lateWindowsOf(units.policies, units.unitIds);
    const rows: unknown[] = await manager.query(
      `INSERT INTO "actuals_jobs" ("tenant_id", "row_version", "kind", "state", "period_id", "request")
       SELECT p."tenant_id", 1, 'recompute', 'queued', p."id", '{"trigger":"period_settled","scopeUnitIds":null}'::jsonb
         FROM "current_production_periods" p
         JOIN unnest($4::uuid[], $5::int[]) AS w("unit_id", "days") ON w."unit_id" = p."unit_id"
         LEFT JOIN "actuals_runs" r ON r."id" = p."current_actuals_run_id"
        WHERE p."tenant_id" = $1
          AND p."utc_end" <= $2::timestamptz - make_interval(secs => $3)
          AND p."utc_end" > $2::timestamptz - make_interval(days => w."days")
          AND (r."id" IS NULL OR EXISTS (
                SELECT 1 FROM "signals" g JOIN "measurement_samples" s ON s."signal_id" = g."id"
                 WHERE g."tenant_id" = p."tenant_id" AND g."unit_id" = p."unit_id"
                   AND g."semantic_type" IN ('counter', 'rate') AND g."effective_from" < p."utc_end"
                   AND (g."effective_to" IS NULL OR g."effective_to" > p."utc_start")
                   AND s."tenant_id" = p."tenant_id"
                   AND s."observed_at" >= p."utc_start" - make_interval(secs => g."max_gap_seconds")
                   AND s."observed_at" < p."utc_end" + make_interval(secs => g."max_gap_seconds")
                   AND s."inserted_at" > ${INPUTS_READ_AT})
               OR EXISTS (
                SELECT 1 FROM "accounting_revisions" ar
                  JOIN "calculation_runs" cr ON cr."id" = ar."current_run_id"
                 WHERE ar."period_id" = p."id" AND ar."lifecycle" IN ('draft', 'in_review')
                   AND cr."input_fingerprint"->>'asOf' IS NOT NULL)
               OR ${LATE_STATE_SAMPLES})
       ON CONFLICT ("period_id") WHERE "state" = 'queued' AND "kind" = 'recompute' DO NOTHING
       RETURNING "id"`,
      [
        tenantId,
        now,
        appConfig().ACTUALS_SETTLE_SECONDS,
        [...windows.keys()],
        [...windows.values()],
      ],
    );
    return rows.length;
  }
}
