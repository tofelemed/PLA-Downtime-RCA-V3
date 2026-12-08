import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ShutdownCoordinator } from '../common/scheduling/shutdown-coordinator.service';
import { CadenceRebuildJobsService } from './cadence-rebuild-jobs.service';

/** Polls queued cadence rebuild jobs (P7 perf C). Live only where the scheduler runs (PROCESS_ROLE worker/all). */
@Injectable()
export class CadenceRebuildProcessor {
  private readonly logger = new Logger(CadenceRebuildProcessor.name);

  constructor(
    private readonly jobs: CadenceRebuildJobsService,
    private readonly shutdown: ShutdownCoordinator,
  ) {}

  @Cron(CronExpression.EVERY_5_SECONDS)
  async tick(): Promise<void> {
    if (this.shutdown.isShuttingDown) return;
    const processed = await this.shutdown.track(this.jobs.runPending());
    if (processed > 0)
      this.logger.log(`Processed ${processed} cadence rebuild job(s)`);
  }
}
