import { useQuery } from '@tanstack/react-query';
import { v2Request } from '../client';
import type { ListResponse } from '../types/envelopes';
import type { JobAccepted } from '../types/envelopes';
import type { CadenceDecisionInput, CadenceDecisionOutcome, CadenceRebuildJobView, CreateUnitCadenceBody, UnitCadenceRequestView, UnitPeriodGrainView } from '../types/unit-cadence';
import { v2Keys } from './query-keys';
import { STALE_TIME } from './stale-times';
import { useV2Command } from './use-v2-command';
import { useV2TenantId } from './use-v2-tenant';

/** Most cadence rows a unit lists (a few changes a year). */
const PAGE = 100;

/** The unit's cadence rows, newest first date first: proposed, approved, rejected and superseded. */
export function useUnitPeriodGrains(unitId: string | null) {
  const tenantId = useV2TenantId();
  return useQuery({
    queryKey: v2Keys.list(tenantId ?? '-', 'unit-period-grains', { scope: { unitIds: unitId ? [unitId] : [] } }),
    enabled: Boolean(tenantId && unitId),
    staleTime: STALE_TIME['unit-period-grains'],
    queryFn: async ({ signal }) =>
      (await v2Request<ListResponse<UnitPeriodGrainView>>({ method: 'GET', path: '/unit-period-grains', query: { unitId: unitId ?? undefined, limit: PAGE }, signal })).data,
  });
}

/** Requests a unit's cadence from a date; it applies once another approver approves it. */
export function useRequestCadence() {
  const tenantId = useV2TenantId();
  return useV2Command<CreateUnitCadenceBody, UnitCadenceRequestView>({
    run: async ({ input, idempotencyKey }) => (await v2Request<UnitCadenceRequestView>({ method: 'POST', path: '/unit-period-grains', body: input, idempotencyKey })).data,
    changes: () => (tenantId ? { tenantId, entityType: 'unit_period_grain' } : null),
    retries: 0,
  });
}

/**
 * Approves or rejects a whole request (another approver than its author). A large approval answers 202 with a job
 * (P7 perf C): the outcome names it, and the request stays waiting until the job has applied it.
 */
export function useDecideCadence() {
  const tenantId = useV2TenantId();
  return useV2Command<CadenceDecisionInput, CadenceDecisionOutcome>({
    run: async ({ input, idempotencyKey }) => {
      const reason = input.reason?.trim();
      const body = input.action === 'reject' ? { reason: reason ?? '' } : reason ? { reason } : {};
      const path = `/unit-period-grains/requests/${input.requestId}/${input.action}`;
      const response = await v2Request<UnitCadenceRequestView | JobAccepted>({ method: 'POST', path, body, idempotencyKey });
      if (response.status === 202) return { kind: 'queued', jobId: (response.data as JobAccepted).jobId };
      return { kind: 'decided', request: response.data as UnitCadenceRequestView };
    },
    changes: () => (tenantId ? { tenantId, entityType: 'unit_period_grain' } : null),
    retries: 0,
  });
}

const TERMINAL = new Set(['completed', 'failed']);

/** A queued approval's job, polled every 1.5 s until it completes or fails. */
export function useCadenceRebuildJob(jobId: string | null) {
  const tenantId = useV2TenantId();
  return useQuery({
    queryKey: v2Keys.detail(tenantId ?? '-', 'jobs', jobId ?? '-', 'cadence-rebuild'),
    enabled: Boolean(tenantId && jobId),
    queryFn: async ({ signal }) => (await v2Request<CadenceRebuildJobView>({ method: 'GET', path: `/unit-period-grains/rebuild-jobs/${jobId}`, signal })).data,
    refetchInterval: (query) => (query.state.data && TERMINAL.has(query.state.data.state) ? false : 1500),
  });
}
