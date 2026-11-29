/**
 * Which half of the system a Node process runs (spec §4.1): `api` = HTTP controllers only, `worker` =
 * schedulers and jobs only, `all` = both in one process. The list lives with the configuration schema so
 * `common/scheduling/process-role.ts` can read `appConfig()` without an import cycle.
 */
export const PROCESS_ROLES = ['api', 'worker', 'all'] as const;

export type ProcessRole = (typeof PROCESS_ROLES)[number];
