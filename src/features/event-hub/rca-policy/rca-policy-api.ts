import { useQuery } from '@tanstack/react-query';
import { v2Request } from '@/api/v2/client';
import { v2Keys } from '@/api/v2/queries/query-keys';
import { usePagedQuery } from '@/api/v2/queries/use-paged-query';
import { useV2Command } from '@/api/v2/queries/use-v2-command';
import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import type { RcaConsequenceClass } from '@/api/v2/types/rca-workflow';
import type { REPORTING_CURRENCY } from '@/features/ux-kit/format/money-format';

export type RcaRepeatMatch = 'asset' | 'asset_and_mode' | 'asset_mode_and_mechanism';
/** The money limit is in USD only (owner decision 9). */
export type RcaCostCurrency = typeof REPORTING_CURRENCY;

/** The workflow rule sections of the policy (SME CA2–CA7). */
export interface RcaPolicyRules {
  effectiveness: {
    baselineLookbackDays: number;
    minExposureHours: number;
    requiredReduction: number;
    reviewDays: number;
    zeroRepeatClasses: string[];
    /** 0–1: state-data coverage the window after an action needs for a verdict (server default 0.95) */
    minimumCoverage?: number;
  };
  fmea: {
    method: 'rpn' | 'action_priority';
    rpnThreshold: number;
    severityReview: number;
    priorityRules: Array<{ priority: string; severityMin: number; occurrenceMin: number; detectionMin: number }>;
  };
  fiveWhy: { guidelineLevels: number; minLevels: number; evidencePerLevel: boolean; unsupportedRootCauses: string[] };
  investigation: Record<string, { methodGroups: string[][]; minTeamMembers: number }>;
  /**
   * P03 D12: a root cause without supporting evidence blocks accepting an investigation from this consequence class up;
   * null = advice only. A version written before the rule carries none (the server default `significant` applies).
   */
  rootCauseEvidence?: { blockFrom: RcaConsequenceClass | null };
}

/**
 * One `rca_policy` version (backend `RcaPolicyVersionV2View`; D13, SME D17 / CA2–CA8): tenant-wide when
 * `unitId` is null. The whole parsed body: the any-of triggers and the workflow rules.
 */
export interface RcaPolicyVersion extends RcaPolicyRules {
  id: string;
  unitId: string | null;
  version: number;
  /** a save answers `proposed`: in force once a second manager approves it (C02) */
  state: 'proposed' | 'approved' | 'rejected';
  durationThresholdSeconds: number;
  costThreshold: number | null;
  costCurrency: RcaCostCurrency | null;
  lostQuantityShareOfDailyPlan: number | null;
  repeatCount: number;
  repeatWindowDays: number;
  repeatMatch: RcaRepeatMatch;
  criticalAssets: { criticalities: string[]; thresholdFactor: number };
  cumulative: { windowDays: number; downtimeSeconds: number } | null;
  consequence: { solTypes: string[]; severities: string[] };
  autoCreate: 'recommend' | 'create';
  effectiveFrom: string;
  effectiveTo: string | null;
  approvedBy: string | null;
  approvedAt: string | null;
  notes: string | null;
  createdAt: string;
  rowVersion: number;
}

export interface RcaPolicyInput {
  unitId: string | null;
  durationThresholdSeconds: number;
  repeatCount: number;
  repeatWindowDays: number;
  autoCreate: 'recommend' | 'create';
  costThreshold: number | null;
  costCurrency: RcaCostCurrency | null;
  lostQuantityShareOfDailyPlan: number | null;
  repeatMatch: RcaRepeatMatch;
  criticalAssets: { criticalities: string[]; thresholdFactor: number };
  cumulative: { windowDays: number; downtimeSeconds: number } | null;
  notes?: string;
  /** the workflow rules (SME CA2–CA7); the server parser validates them (422 INVALID_POLICY) */
  effectiveness?: RcaPolicyRules['effectiveness'];
  fmea?: RcaPolicyRules['fmea'];
  fiveWhy?: RcaPolicyRules['fiveWhy'];
  investigation?: RcaPolicyRules['investigation'];
  rootCauseEvidence?: RcaPolicyRules['rootCauseEvidence'];
}

/**
 * Policy reads are cached under the RCA recommendation resource: a new policy version changes which
 * recommendations fire, and every `rca_recommendation` notice refreshes both.
 */
const RESOURCE = 'rca-recommendations' as const;
const scopeQuery = (unitId: string | null) => (unitId ? { unitId } : {});

/** The version in force now for the scope (the server seeds the SME D17 pilot on first read). */
export function useCurrentRcaPolicy(unitId: string | null) {
  const tenantId = useV2TenantId();
  return useQuery({
    queryKey: v2Keys.list(tenantId ?? '-', RESOURCE, { filters: { policy: 'current', unitId } }),
    enabled: Boolean(tenantId),
    staleTime: 60_000,
    queryFn: async ({ signal }) =>
      (await v2Request<RcaPolicyVersion>({ method: 'GET', path: '/rca-policies/current', query: scopeQuery(unitId), signal })).data,
  });
}

/** Versions of the scope, newest first, 20 per page. */
export function useRcaPolicyVersions(unitId: string | null) {
  return usePagedQuery<RcaPolicyVersion>({
    resource: RESOURCE,
    path: '/rca-policies',
    query: scopeQuery(unitId),
    key: { filters: { policy: 'versions', unitId } },
  });
}

/** A proposed version a second manager approver approves (C02; tenant-wide needs a tenant-wide grant). */
export function useCreateRcaPolicy() {
  const tenantId = useV2TenantId();
  return useV2Command<RcaPolicyInput, RcaPolicyVersion>({
    run: async ({ input, idempotencyKey }) =>
      (await v2Request<RcaPolicyVersion>({ method: 'POST', path: '/rca-policies', body: input, idempotencyKey })).data,
    retries: 0,
    changes: () => (tenantId ? [{ tenantId, entityType: 'rca_recommendation' }, { tenantId, entityType: 'plant_policy' }] : null),
  });
}
