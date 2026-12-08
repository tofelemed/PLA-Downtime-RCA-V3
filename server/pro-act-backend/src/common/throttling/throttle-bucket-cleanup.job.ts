import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { ShutdownCoordinator } from '../scheduling/shutdown-coordinator.service';
import { PostgresThrottlerStorage } from './postgres-throttler-storage';

/** Hourly purge of shared rate-limit buckets whose window and block have ended. Worker/all roles only. */
@Injectable()
export class ThrottleBucketCleanupJob {
  private readonly logger = new Logger(ThrottleBucketCleanupJob.name);
  private readonly store: PostgresThrottlerStorage;

  constructor(
    @InjectDataSource() dataSource: DataSource,
    private readonly shutdown: ShutdownCoordinator,
  ) {
    this.store = new PostgresThrottlerStorage(dataSource);
  }

  @Cron(CronExpression.EVERY_HOUR)
  async purge(): Promise<void> {
    if (this.shutdown.isShuttingDown) return;
    const removed = await this.shutdown.track(this.store.purgeExpired());
    if (removed > 0) {
      this.logger.log(`Purged ${removed} expired rate-limit bucket(s)`);
    }
  }
}
