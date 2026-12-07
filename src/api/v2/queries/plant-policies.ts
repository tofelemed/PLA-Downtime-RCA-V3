import { useQuery } from '@tanstack/react-query';
import { v2Request } from '../client';
import type { ListResponse } from '../types/envelopes';
import type { PlantPolicyKind, PolicyCurrentView, PolicyDecisionInput, PolicyVersionState, PolicyVersionView } from '../types/plant-policies';
import { v2Keys } from './query-keys';
import { STALE_TIME } from './stale-times';
import { useV2Command } from './use-v2-command';
import { useV2TenantId } from './use-v2-tenant';

/** Most versions one scope lists (a handful of changes a year). */
const PAGE = 100;

/** The create route of each writable kind; RCA triggers are written through `/rca-policies` (not here). */
export const POLICY_CREATE_PATHS: Readonly<Record<PlantPolicyKind, string | null>> = {
  month_close: '/month-close-policies',
  reconciliation_sla: '/reconciliation-sla-policies',
  coverage_gate: '/coverage-gate-policies',
  reconciliation_tolerance: '/reconciliation-tolerance-policies',
  oee_policy: '/oee-core-policies',
  rca_policy: null,
  work_reminders: '/work-reminder-policies',
};

/**
 * What a plant-rule draft or decision changes: the plant-rule reads, and the in-force reads that follow a rule (month
 * close, period summaries and period accounting), through `RELATED_RESOURCES.plant_policy`.
 */
const changeOf = (tenantId: string | null) => (tenantId ? { tenantId, entityType: 'plant_policy' } : null);

const unitQuery = (unitId: string | null | undefined) => (unitId ? { unitId } : {});

/** The approved version in force of a kind for the plant (no unit) or a unit, and the drafts prepared from it. */
export function usePolicyCurrent(kind: PlantPolicyKind, unitId?: string | null) {
  const tenantId = useV2TenantId();
  return useQuery({
    queryKey: v2Keys.detail(tenantId ?? '-', 'policy-versions', kind, unitId ?? 'plant'),
    enabled: Boolean(tenantId),
    staleTime: STALE_TIME['policy-versions'],
    queryFn: async ({ signal }) =>
      (await v2Request<PolicyCurrentView>({ method: 'GET', path: '/policy-versions/current', query: { kind, ...unitQuery(unitId) }, signal })).data,
  });
}

export interface PolicyVersionsFilter {
  unitId?: string | null;
  state?: PolicyVersionState;
}

/** Versions of a kind, newest first; `state: 'proposed'` lists every pending draft, stale ones included. */
export function usePolicyVersions(kind: PlantPolicyKind, { unitId, state }: PolicyVersionsFilter = {}) {
  const tenantId = useV2TenantId();
  return useQuery({
    queryKey: v2Keys.list(tenantId ?? '-', 'policy-versions', { scope: { unitIds: unitId ? [unitId] : [] }, filters: { kind, state: state ?? null } }),
    enabled: Boolean(tenantId),
    staleTime: STALE_TIME['policy-versions'],
    queryFn: async ({ signal }) =>
      (
        await v2Request<ListResponse<PolicyVersionView>>({
          method: 'GET',
          path: '/policy-versions',
          query: { kind, ...unitQuery(unitId), ...(state ? { state } : {}), limit: PAGE },
          signal,
        })
      ).data,
  });
}

/**
 * Drafts a new version of a writable kind; it comes into force once another approver approves it. The body is the
 * kind's create DTO (`MonthClosePolicyBody` … `OeeCorePolicyBody`), built by `policyCreateBody` and pinned against the
 * OpenAPI request schemas by `payload-contract.test.ts`.
 */
export function useCreatePolicyDraft(kind: PlantPolicyKind) {
  const tenantId = useV2TenantId();
  return useV2Command<Readonly<Record<string, unknown>>, PolicyVersionView>({
    run: async ({ input, idempotencyKey }) => {
      const path = POLICY_CREATE_PATHS[kind];
      if (!path) throw new Error(`${kind} has no draft route here`);
      return (await v2Request<PolicyVersionView>({ method: 'POST', path, body: input, idempotencyKey })).data;
    },
    changes: () => changeOf(tenantId),
    retries: 0,
  });
}

/** Approves (no body) or rejects (with a reason) a pending plant-rule draft. */
export function useDecidePolicyVersion() {
  const tenantId = useV2TenantId();
  return useV2Command<PolicyDecisionInput, PolicyVersionView>({
    run: async ({ input, idempotencyKey }) => {
      const body = input.decision === 'reject' ? { reason: input.reason ?? '' } : {};
      return (await v2Request<PolicyVersionView>({ method: 'POST', path: `/policy-versions/${input.id}/${input.decision}`, body, idempotencyKey })).data;
    },
    changes: () => changeOf(tenantId),
    retries: 0,
  });
}
