import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { appConfig } from '../../config/app-config';
import { ShutdownCoordinator } from '../../common/scheduling/shutdown-coordinator.service';
import { isPolicyNotApproved } from '../../policies/policy-errors';
import { RcaTriggerService } from './rca-trigger.service';

/**
 * Open events, oldest first, of plants with an approved `rca_policy` in force at the event's start (the
 * unit's own or the tenant-wide one, the version `resolveRca` reads): a plant whose RCA rules await sign-off
 * never fills the batch and starves the others (owner N4). `IDX_accounting_policies_lookup` serves the EXISTS.
 */
const OPEN_EVENTS_SQL = `SELECT e."id", e."tenant_id" FROM "production_events" e
 WHERE e."end_time" IS NULL AND e."physical_state" = 'open' AND e."start_time" < $1
   AND EXISTS (SELECT 1 FROM "accounting_policies" p
     WHERE p."tenant_id" = e."tenant_id" AND p."policy_kind" = 'rca_policy'
       AND (p."unit_id" = e."unit_id" OR p."unit_id" IS NULL)
       AND p."approved_at" IS NOT NULL
       AND p."effective_from" <= e."start_time"
       AND (p."effective_to" IS NULL OR p."effective_to" > e."start_time"))
 ORDER BY e."start_time", e."id" LIMIT $2`;

/**
 * Open events change no row while their elapsed time grows, so no `EventChanged` arrives when they cross
 * a threshold: this worker sweep (every 5 min, worker/all roles) re-evaluates open events of every
 * tenant, oldest first, at most `RCA_SWEEP_BATCH` (default 500) per run. Provisional
 * firings are recorded once; closure confirms them through the event consumer. A plant without approved
 * RCA rules is skipped with one debug line per plant per process.
 */
@Injectable()
export class RcaTriggerSweepJob {
  private readonly logger = new Logger(RcaTriggerSweepJob.name);
  private readonly skipped = new Set<string>();

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly triggers: RcaTriggerService,
    private readonly shutdown: ShutdownCoordinator,
  ) {}

  @Cron(CronExpression.EVERY_5_MINUTES)
  async run(): Promise<void> {
    if (this.shutdown.isShuttingDown) return;
    const fired = await this.shutdown.track(this.sweep());
    if (fired > 0) this.logger.log(`RCA sweep recorded ${fired} new firing(s)`);
  }

  async sweep(now: Date = new Date()): Promise<number> {
    const rows: Array<{ id: string; tenant_id: string }> =
      await this.dataSource.query(OPEN_EVENTS_SQL, [
        now,
        appConfig().RCA_SWEEP_BATCH,
      ]);
    let fired = 0;
    for (const row of rows) {
      if (this.shutdown.isShuttingDown) break;
      try {
        const results = await this.triggers.evaluate(
          row.tenant_id,
          row.id,
          now,
        );
        fired += results.filter(
          (r) => r.outcome !== 'suppressed_duplicate',
        ).length;
      } catch (error: unknown) {
        this.report(row, error);
      }
    }
    return fired;
  }

  private report(row: { id: string; tenant_id: string }, error: unknown): void {
    if (isPolicyNotApproved(error)) {
      if (this.skipped.has(row.tenant_id)) return;
      this.skipped.add(row.tenant_id);
      this.logger.debug(
        `plant ${row.tenant_id} skipped: no approved RCA rules`,
      );
      return;
    }
    const message = error instanceof Error ? error.message : String(error);
    this.logger.warn(`RCA sweep of event ${row.id} failed: ${message}`);
  }
}
