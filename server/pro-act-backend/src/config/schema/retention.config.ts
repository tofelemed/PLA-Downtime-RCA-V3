import { IsInt, Min } from 'class-validator';
import { EnvInt } from './env-parsers';

/** Data retention windows (DB-07) and the outbox purge. */
export class RetentionConfig {
  /** `audit_logs`, the request log of the audit interceptor (owner decision 2026-10-14) */
  @EnvInt()
  @IsInt()
  @Min(1)
  AUDIT_REQUEST_LOG_RETENTION_DAYS = 30;

  /** `audit_log`, the trail of domain commands (owner decision 2026-10-14) */
  @EnvInt()
  @IsInt()
  @Min(1)
  AUDIT_TRAIL_RETENTION_DAYS = 30;

  /** monthly `raw_observations` partitions older than this are dropped (D27, decision 27) */
  @EnvInt()
  @IsInt()
  @Min(1)
  RAW_RETENTION_DAYS = 30;

  /** monthly `measurement_samples` partitions older than this are dropped (F2) */
  @EnvInt()
  @IsInt()
  @Min(1)
  SAMPLE_RETENTION_DAYS = 90;

  @EnvInt()
  @IsInt()
  @Min(1)
  RETENTION_BATCH = 1000;

  @EnvInt()
  @IsInt()
  @Min(1)
  OUTBOX_RETENTION_DAYS = 90;

  @EnvInt()
  @IsInt()
  @Min(1)
  OUTBOX_RETENTION_BATCH = 1000;
}
