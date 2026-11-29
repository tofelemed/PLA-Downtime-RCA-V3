import { AppConfig, appConfig } from '../../config/app-config';
import { ProcessRole } from '../../config/schema/process-roles';

/**
 * Which half of the system this Node process runs (spec §4.1: one domain codebase, separately
 * deployable API and worker processes).
 *
 * - `api`    HTTP controllers only; schedulers off (`@Cron` providers stay inert).
 * - `worker` schedulers/jobs only; no HTTP API apart from the health probes on WORKER_PORT.
 * - `all`    both in one process. Default when PROCESS_ROLE is unset, so `npm run start:dev`
 *            keeps the historical single-process behaviour.
 */
export type { ProcessRole } from '../../config/schema/process-roles';

/** `PROCESS_ROLE` of the configuration (validated and lower-cased there; unset = `all`). */
export function getProcessRole(
  config: Pick<AppConfig, 'PROCESS_ROLE'> = appConfig(),
): ProcessRole {
  return config.PROCESS_ROLE;
}

/** Cron/interval/timeout providers run everywhere except in the pure API process. */
export function runsSchedulers(role: ProcessRole): boolean {
  return role !== 'api';
}
