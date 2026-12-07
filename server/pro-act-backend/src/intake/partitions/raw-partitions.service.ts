import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { ShutdownCoordinator } from '../../common/scheduling/shutdown-coordinator.service';

/** Days created ahead of time by the daily maintenance run (today … today + 7). */
const DAYS_AHEAD = 7;

/**
 * UTC-day partitions `raw_observations_dYYYYMMDD` of `raw_observations` (P3 3.8a, I16: raw MQTT kept 30 days,
 * dropped a day at a time by `DataRetentionService`). The worker creates today and the next seven days every day;
 * intake also ensures the day of a write once per process and day, so a missed maintenance run never makes an insert
 * fail. Creation is `raw_observations_ensure_partition()` (migration RawObservationsDailyPartitions), idempotent; it
 * returns the monthly partition of an older month that still has one.
 */
@Injectable()
export class RawPartitionsService {
  private readonly logger = new Logger(RawPartitionsService.name);
  private readonly ensured = new Set<string>();

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly shutdown: ShutdownCoordinator,
  ) {}

  /** Makes sure the partition holding `at` exists (one query per process and UTC day). */
  async ensureFor(at: Date): Promise<void> {
    const day = at.toISOString().slice(0, 10);
    if (this.ensured.has(day)) return;
    await this.dataSource.query(
      `SELECT "raw_observations_ensure_partition"($1::timestamptz)`,
      [at],
    );
    this.ensured.add(day);
  }

  @Cron(CronExpression.EVERY_DAY_AT_1AM)
  async maintain(): Promise<string[]> {
    if (this.shutdown.isShuttingDown) return [];
    const rows: Array<{ name: string }> = await this.shutdown.track(
      this.dataSource.query(
        `SELECT "raw_observations_ensure_partition"(now() + make_interval(days => d)) AS "name"
           FROM generate_series(0, $1) AS d`,
        [DAYS_AHEAD],
      ),
    );
    const names = [...new Set(rows.map((row) => row.name))];
    this.logger.log(`Raw observation partitions present: ${names.join(', ')}`);
    return names;
  }
}
