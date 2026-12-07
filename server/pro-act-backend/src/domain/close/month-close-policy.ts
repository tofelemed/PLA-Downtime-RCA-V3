import {
  flag,
  integer,
  positive,
  Raw,
  record,
  stringList,
  WorkflowPolicyError,
} from './policy-fields';

/**
 * Materiality routing (SME R1): when the month's approved Unaccounted, bridge and tolerance adjustments of
 * one unit of measure reach the threshold, an extra reviewer signs before finance. Off by default.
 */
export interface MaterialityRule {
  enabled: boolean;
  /** unit of measure → quantity at or above which the month needs the extra review */
  thresholds: Record<string, number>;
  /** scope roles that may give the extra review */
  reviewerRoles: string[];
}

/**
 * `month_close` body (contracts/policies/month_close.schema.json; SME R1 / R4 pilot settings). The month
 * calendar and the weekend are plant settings (Task 1.6, A25: `tenants.calendar_system`, `tenants.weekend_days`,
 * read through the plant clock); the legacy body keys `financialCalendar` and `weekendDays` are ignored.
 */
export interface MonthClosePolicy {
  /** quantities closed by plant management by this working day after month end */
  quantitiesCloseWorkingDay: number;
  /** finance sign-off by this working day after month end */
  financeSignOffWorkingDay: number;
  /** an open change proposal of the month blocks the close until it is accepted or dismissed */
  blockOnOpenProposals: boolean;
  /**
   * owner decision 14 Oct 2026 (SME R2): every production day of every unit must be certified, not only its
   * periods approved; a version written before the option has none (false)
   */
  requireCertifiedDays: boolean;
  materiality: MaterialityRule;
}

export const MATERIALITY_OFF: MaterialityRule = {
  enabled: false,
  thresholds: {},
  reviewerRoles: ['production_accountant'],
};

/**
 * Pilot default (SME R4: quantities by working day 3, finance by working day 5), the same for every plant:
 * the month calendar and weekend come from the plant settings. Seeds a plant's first version only.
 */
export function monthCloseDefault(): MonthClosePolicy {
  return {
    quantitiesCloseWorkingDay: 3,
    financeSignOffWorkingDay: 5,
    blockOnOpenProposals: true,
    requireCertifiedDays: true,
    materiality: MATERIALITY_OFF,
  };
}

function materiality(raw: Raw): MaterialityRule {
  const thresholds = record(raw.thresholds, 'materiality.thresholds');
  return {
    enabled: flag(raw.enabled, 'materiality.enabled'),
    thresholds: Object.fromEntries(
      Object.entries(thresholds).map(([uom, quantity]) => [
        uom,
        positive(quantity, `materiality.thresholds.${uom}`),
      ]),
    ),
    reviewerRoles: stringList(raw.reviewerRoles, 'materiality.reviewerRoles'),
  };
}

/** Parses a stored body; the legacy keys `financialCalendar` and `weekendDays` are ignored (Task 1.6). */
export function parseMonthClosePolicy(body: unknown): MonthClosePolicy {
  const raw = record(body, 'month_close');
  const policy: MonthClosePolicy = {
    quantitiesCloseWorkingDay: integer(
      raw.quantitiesCloseWorkingDay,
      'quantitiesCloseWorkingDay',
      1,
    ),
    financeSignOffWorkingDay: integer(
      raw.financeSignOffWorkingDay,
      'financeSignOffWorkingDay',
      1,
    ),
    blockOnOpenProposals: flag(
      raw.blockOnOpenProposals,
      'blockOnOpenProposals',
    ),
    requireCertifiedDays:
      raw.requireCertifiedDays === undefined
        ? false
        : flag(raw.requireCertifiedDays, 'requireCertifiedDays'),
    materiality: materiality(record(raw.materiality, 'materiality')),
  };
  if (policy.financeSignOffWorkingDay < policy.quantitiesCloseWorkingDay) {
    throw new WorkflowPolicyError(
      'finance signs off after quantities are closed',
    );
  }
  return policy;
}
