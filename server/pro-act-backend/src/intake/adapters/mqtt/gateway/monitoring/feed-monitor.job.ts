import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ShutdownCoordinator } from '../../../../../common/scheduling/shutdown-coordinator.service';
import { FeedMonitorService } from './feed-monitor.service';

/**
 * The feed monitor's clock (I15): every minute where the scheduler runs (worker / all; inert in the API process like
 * every `@Cron` provider), skipped once a shutdown has started. A failed run is logged; the next minute retries.
 */
@Injectable()
export class FeedMonitorJob {
  private readonly logger = new Logger(FeedMonitorJob.name);

  constructor(
    private readonly monitor: FeedMonitorService,
    private readonly shutdown: ShutdownCoordinator,
  ) {}

  @Cron(CronExpression.EVERY_MINUTE)
  async run(): Promise<void> {
    if (this.shutdown.isShuttingDown) return;
    try {
      const run = await this.shutdown.track(this.monitor.runOnce(new Date()));
      if (run.raised > 0 || run.cleared > 0) {
        this.logger.log(
          `Feed alerts raised: ${run.raised}, cleared: ${run.cleared}`,
        );
      }
    } catch (error) {
      this.logger.error(
        'Feed monitor run failed',
        error instanceof Error ? error.stack : String(error),
      );
    }
  }
}
