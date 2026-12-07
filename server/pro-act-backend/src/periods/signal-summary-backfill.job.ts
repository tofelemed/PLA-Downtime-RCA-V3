import { Injectable, Logger } from '@nestjs/common';
import { Timeout } from '@nestjs/schedule';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { appConfig } from '../config/app-config';
import { ShutdownCoordinator } from '../common/scheduling/shutdown-coordinator.service';
import { ActualsRunnerService } from './actuals-runner.service';
import { sampleHorizon } from './period-signal-summaries';

const BATCH = 200;

/**
 * Computed periods without any signal summary whose unit has counter / rate signals over the period and whose
 * start is still after the sample horizon (the runner checks the exact read margin), oldest first, keyset by id
 * within a start instant.
 */
const CANDIDATES_SQL = `SELECT p."id", p."utc_start" FROM "current_production_periods" p
 WHERE p."current_actuals_run_id" IS NOT NULL
   AND p."utc_start" > $1
   AND (p."utc_start", p."id") > ($2::timestamptz, $3::uuid)
   AND NOT EXISTS (SELECT 1 FROM "period_signal_summaries" s WHERE s."period_id" = p."id")
   AND EXISTS (SELECT 1 FROM "signals" g
                WHERE g."tenant_id" = p."tenant_id" AND g."unit_id" = p."unit_id"
                  AND g."semantic_type" IN ('counter', 'rate')
                  AND g."effective_from" < p."utc_end"
                  AND (g."effective_to" IS NULL OR g."effective_to" > p."utc_start"))
 ORDER BY p."utc_start", p."id"
 LIMIT ${BATCH}`;

/**
 * One-time summary backfill of the P3 fix wave (ruling I-1a): periods computed before 3.8b kept no signal
 * summaries, so once their samples expire they could not be recomputed. Shortly after a worker starts, every such
 * period still inside the sample horizon gets its summaries (no new run). Idempotent: a period with summaries is
 * never selected again, so later starts find nothing to do.
 */
@Injectable()
export class SignalSummaryBackfillJob {
  private readonly logger = new Logger(SignalSummaryBackfillJob.name);

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly runner: ActualsRunnerService,
    private readonly shutdown: ShutdownCoordinator,
  ) {}

  @Timeout(60_000)
  async run(): Promise<void> {
    if (this.shutdown.isShuttingDown) return;
    const result = await this.shutdown.track(this.backfill());
    if (result.periods > 0) {
      this.logger.log(
        `Signal summaries backfilled for ${result.periods} periods (${result.rows} rows, ${result.failed} failed)`,
      );
    }
  }

  async backfill(
    now: Date = new Date(),
  ): Promise<{ periods: number; rows: number; failed: number }> {
    const horizon = sampleHorizon(now, appConfig().SAMPLE_RETENTION_DAYS);
    const totals = { periods: 0, rows: 0, failed: 0 };
    let after: { at: Date; id: string } = {
      at: horizon,
      id: '00000000-0000-0000-0000-000000000000',
    };
    for (;;) {
      if (this.shutdown.isShuttingDown) break;
      const page: Array<{ id: string; utc_start: Date }> =
        await this.dataSource.query(CANDIDATES_SQL, [
          horizon,
          after.at,
          after.id,
        ]);
      for (const row of page) await this.one(row.id, now, totals);
      if (page.length < BATCH) break;
      const last = page[page.length - 1];
      after = { at: last.utc_start, id: last.id };
    }
    return totals;
  }

  private async one(
    periodId: string,
    now: Date,
    totals: { periods: number; rows: number; failed: number },
  ): Promise<void> {
    try {
      const rows = await this.runner.backfillSummaries(periodId, now);
      if (rows > 0) totals.periods += 1;
      totals.rows += rows;
    } catch (error) {
      totals.failed += 1;
      this.logger.warn(
        `Signal summary backfill failed for period ${periodId}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}
