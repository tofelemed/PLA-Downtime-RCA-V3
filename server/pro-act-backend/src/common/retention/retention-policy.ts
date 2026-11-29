import { AppConfig, appConfig } from '../../config/app-config';

/**
 * Data retention windows (DB-07), from the configuration: both audit tables 30 days (owner decision
 * 2026-10-14), raw source observations 30 days (decision 27, 29 Nov 2026) and signal samples 90 days (F2),
 * each overridable in `.env`. The configuration refuses to start on a value that is not a whole number of
 * days ≥ 1. A policy built in code may set a window to null to keep that table.
 */
export interface RetentionPolicy {
  /** `audit_logs`, the request log of the global audit interceptor (by `timestamp`) */
  requestLogDays: number | null;
  /** `audit_log`, the append-only trail of domain commands (by `at`) */
  auditTrailDays: number | null;
  /** monthly `raw_observations` partitions whose whole month is older than the window are dropped */
  rawDays: number | null;
  /** monthly `measurement_samples` partitions whose whole month is older than the window are dropped */
  sampleDays: number | null;
  /** rows deleted per statement */
  batchSize: number;
}

type RetentionKeys = Pick<
  AppConfig,
  | 'AUDIT_REQUEST_LOG_RETENTION_DAYS'
  | 'AUDIT_TRAIL_RETENTION_DAYS'
  | 'RAW_RETENTION_DAYS'
  | 'SAMPLE_RETENTION_DAYS'
  | 'RETENTION_BATCH'
>;

export function readRetentionPolicy(
  config: RetentionKeys = appConfig(),
): RetentionPolicy {
  return {
    requestLogDays: config.AUDIT_REQUEST_LOG_RETENTION_DAYS,
    auditTrailDays: config.AUDIT_TRAIL_RETENTION_DAYS,
    rawDays: config.RAW_RETENTION_DAYS,
    sampleDays: config.SAMPLE_RETENTION_DAYS,
    batchSize: config.RETENTION_BATCH,
  };
}

export const isRetentionEnabled = (policy: RetentionPolicy) =>
  policy.requestLogDays !== null ||
  policy.auditTrailDays !== null ||
  policy.rawDays !== null ||
  policy.sampleDays !== null;
