import { IsIn, IsInt, Max, Min } from 'class-validator';
import { EnvInt, EnvLowercase } from './env-parsers';
import { PROCESS_ROLES, ProcessRole } from './process-roles';

/** Process role, worker health port, shutdown drain, outbox relay, the leases of background jobs and the reminder window. */
export class JobsConfig {
  /** api = HTTP only, worker = schedulers only, all = both in one process (any case) */
  @EnvLowercase()
  @IsIn(PROCESS_ROLES)
  PROCESS_ROLE: ProcessRole = 'all';

  /** health probes of the worker process */
  @EnvInt()
  @IsInt()
  @Min(1)
  @Max(65535)
  WORKER_PORT = 4005;

  /** in-flight jobs may finish this long on SIGTERM; 0 = do not wait */
  @EnvInt()
  @IsInt()
  @Min(0)
  SHUTDOWN_DRAIN_TIMEOUT_MS = 30_000;

  @EnvInt()
  @IsInt()
  @Min(1)
  OUTBOX_BATCH_SIZE = 100;

  @EnvInt()
  @IsInt()
  @Min(1)
  OUTBOX_PUBLISH_TIMEOUT_MS = 10_000;

  @EnvInt()
  @IsInt()
  @Min(1)
  OUTBOX_MAX_ATTEMPTS = 12;

  @EnvInt()
  @IsInt()
  @Min(1)
  BULK_JOB_LEASE_SECONDS = 120;

  @EnvInt()
  @IsInt()
  @Min(1)
  ACTUALS_JOB_LEASE_SECONDS = 120;

  @EnvInt()
  @IsInt()
  @Min(1)
  PLAN_GENERATION_LEASE_SECONDS = 120;

  /** a cadence rebuild job runs in one transaction; its lease must outlast the longest rebuild */
  @EnvInt()
  @IsInt()
  @Min(1)
  CADENCE_REBUILD_LEASE_SECONDS = 600;

  @EnvInt()
  @IsInt()
  @Min(1)
  RCA_SWEEP_BATCH = 500;

  /** how far back the work and downtime reminders look at due dates and stops, days (the queue window) */
  @EnvInt()
  @IsInt()
  @Min(1)
  NOTIFY_LOOKBACK_DAYS = 62;
}
