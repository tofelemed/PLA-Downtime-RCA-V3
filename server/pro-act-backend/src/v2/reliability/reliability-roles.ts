import { RoleName } from '../../auth/roles/role-model';

/**
 * Failure dictionary: the master-data writers (DECISIONS 2026-10-19 "writing stays with master-data roles"; owner D24,
 * Ask 50.1). Reliability engineers validate failure detail on stops against it and read it; they do not curate it.
 */
export const DICTIONARY_WRITERS: readonly RoleName[] = [
  'master_data_admin',
  'manager_approver',
];

/** Standby demand / test logs (SME D9): field records of operators and maintenance, imports from integration. */
export const STANDBY_WRITERS: readonly RoleName[] = [
  'operator',
  'reliability_engineer',
  'integration_admin',
  'manager_approver',
];

/** CMMS work-order operations (SME D10): maintenance and the integration that maps the CMMS export. */
export const WORK_ORDER_WRITERS: readonly RoleName[] = [
  'reliability_engineer',
  'integration_admin',
  'manager_approver',
];

/** Unit state mappings and staleness settings (SME D1 / D2): automation and operations approve them. */
export const STATE_MAPPING_WRITERS: readonly RoleName[] = [
  'integration_admin',
  'manager_approver',
];
