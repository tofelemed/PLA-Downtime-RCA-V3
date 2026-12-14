import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import type { RcaAnalysesView } from '../types/rca-analyses';
import type {
  EventEvidencePackageView,
  RcaActionView,
  RcaCaseListItemView,
  RcaCaseSummaryCounts,
  RcaCaseSummaryView,
  RcaCaseView,
  RcaEvidenceOptions,
  RcaLinkView,
  RcaOutcomeView,
  RcaRecommendationView,
} from '../types/rca';
import type { RcaCaseCauseView } from '../types/rca-causes';
import type { RcaHistoryEntryView } from '../types/rca-history';
import type { RcaCaseReadinessView } from '../types/rca-workflow';
import type { ListResponse } from '../types/envelopes';
import { v2Request } from '../client';
import { v2 } from '../v2';
import { v2Keys } from './query-keys';
import { STALE_TIME } from './stale-times';
import { usePagedQuery } from './use-paged-query';
import { flattenPages, useV2InfiniteList } from './use-v2-list';
import { useV2TenantId } from './use-v2-tenant';

/** Server-side case search (plan 3.9 §16.2): status, unit, asset / reason / window of linked events, cause code, title. */
export interface RcaCaseFilters {
  status?: string;
  priority?: string;
  /** true = target date passed and not Closed */
  overdue?: boolean;
  /** true = not Closed (with priority Critical: the "open critical" count of the summary); false = Closed */
  open?: boolean;
  unitId?: string;
  assetId?: string;
  reasonCodeId?: string;
  /** item 1.1: cases with a typed cause of this catalogue code (retired codes included) */
  causeCodeId?: string;
  q?: string;
  from?: string;
  to?: string;
}

export function useRcaCases(filters: RcaCaseFilters, enabled = true) {
  const query = Object.fromEntries(Object.entries(filters).filter(([, value]) => Boolean(value)));
  const list = useV2InfiniteList<RcaCaseSummaryView>({
    resource: 'rca-cases',
    path: '/rcas',
    query: { limit: 20, ...query },
    key: { filters: query },
    enabled,
  });
  return { ...list, items: flattenPages(list.data?.pages) };
}

/** The case list as server pages of 20 (keyset), for the `/rca` table; rows carry the trigger and action counts. */
export function useRcaCasePage(filters: RcaCaseFilters) {
  const query = Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== undefined && value !== ''));
  return usePagedQuery<RcaCaseListItemView>({ resource: 'rca-cases', path: '/rcas', query, key: { filters: query } });
}

/**
 * Counts of the cases in scope (status, overdue, open critical, actions) for the list's KPI cards and the dashboard;
 * `unitId` narrows them to one unit (owner P03 D3: the RCA list follows the header unit).
 */
export function useRcaSummary(unitId?: string | null) {
  const tenantId = useV2TenantId();
  const unit = unitId || undefined;
  return useQuery({
    queryKey: v2Keys.detail(tenantId ?? '-', 'rca-cases', 'summary', unit ? `counts:${unit}` : 'counts'),
    enabled: Boolean(tenantId),
    staleTime: STALE_TIME['rca-cases'],
    // the unit filter is additive (P03 D3); until the generated schema names it, the call goes through the untyped client
    queryFn: async ({ signal }) =>
      (await v2Request<RcaCaseSummaryCounts>({ method: 'GET', path: '/rcas/summary', query: unit ? { unitId: unit } : {}, signal })).data,
  });
}

/** Evidence categories and locations of the tenant (pick lists of the evidence form). */
export function useRcaEvidenceOptions() {
  const tenantId = useV2TenantId();
  return useQuery({
    queryKey: v2Keys.detail(tenantId ?? '-', 'rca-cases', 'evidence-options', 'lists'),
    enabled: Boolean(tenantId),
    staleTime: STALE_TIME['rca-settings'],
    queryFn: async ({ signal }) =>
      (await v2.get<RcaEvidenceOptions, '/api/v2/rcas/evidence-options'>('/api/v2/rcas/evidence-options', { signal })).data,
  });
}

function useRcaDetail<T>(id: string | null, variant: string | undefined, load: (id: string, signal: AbortSignal) => Promise<T>) {
  const tenantId = useV2TenantId();
  return useQuery({
    queryKey: v2Keys.detail(tenantId ?? '-', 'rca-cases', id ?? '-', variant),
    enabled: Boolean(tenantId && id),
    staleTime: STALE_TIME['rca-cases'],
    queryFn: ({ signal }) => load(id as string, signal),
  });
}

export function useRcaCase(id: string | null) {
  return useRcaDetail(id, undefined, async (rcaId, signal) =>
    (await v2.get<RcaCaseView, '/api/v2/rcas/{id}'>('/api/v2/rcas/{id}', { path: { id: rcaId }, signal })).data,
  );
}

/** Loads a case ahead of navigation (row hover in the case list). */
export function usePrefetchRcaCase() {
  const client = useQueryClient();
  const tenantId = useV2TenantId();
  return useCallback(
    (id: string) => {
      if (!tenantId) return;
      void client.prefetchQuery({
        queryKey: v2Keys.detail(tenantId, 'rca-cases', id, undefined),
        staleTime: STALE_TIME['rca-cases'],
        queryFn: async ({ signal }) =>
          (await v2.get<RcaCaseView, '/api/v2/rcas/{id}'>('/api/v2/rcas/{id}', { path: { id }, signal })).data,
      });
    },
    [client, tenantId],
  );
}

/** The analysis tool records of a case (five-why … change; null = not saved yet). */
export function useRcaAnalyses(id: string | null) {
  return useRcaDetail(id, 'analyses', async (rcaId, signal) =>
    (await v2.get<RcaAnalysesView, '/api/v2/rcas/{id}/analyses'>('/api/v2/rcas/{id}/analyses', { path: { id: rcaId }, signal })).data,
  );
}

/** Next moves of the case with their gates, blockers, approver and effectiveness (computed by the server). */
export function useRcaReadiness(id: string | null) {
  return useRcaDetail(id, 'readiness', async (rcaId, signal) =>
    (await v2.get<RcaCaseReadinessView, '/api/v2/rcas/{id}/readiness'>('/api/v2/rcas/{id}/readiness', { path: { id: rcaId }, signal })).data,
  );
}

export function useRcaLinks(id: string | null) {
  return useRcaDetail(id, 'links', async (rcaId, signal) =>
    (await v2.get<RcaLinkView[], '/api/v2/rcas/{id}/links'>('/api/v2/rcas/{id}/links', { path: { id: rcaId }, signal })).data,
  );
}

export function useRcaActions(id: string | null) {
  return useRcaDetail(id, 'actions', async (rcaId, signal) =>
    (await v2.get<RcaActionView[], '/api/v2/rcas/{id}/actions'>('/api/v2/rcas/{id}/actions', { path: { id: rcaId }, signal })).data,
  );
}

/** Item 7: the direct, contributing and root causes of a case (with their catalogue codes). */
export function useRcaCauses(id: string | null) {
  return useRcaDetail(id, 'causes', async (rcaId, signal) =>
    (await v2.get<RcaCaseCauseView[], '/api/v2/rcas/{id}/causes'>('/api/v2/rcas/{id}/causes', { path: { id: rcaId }, signal })).data,
  );
}

/** Item 2: the field history of a case, newest first, as keyset pages. */
export function useRcaHistoryPage(id: string) {
  return usePagedQuery<RcaHistoryEntryView>({
    resource: 'rca-cases',
    path: `/rcas/${encodeURIComponent(id)}/history`,
    query: {},
    key: { filters: { list: 'rca-history', rcaId: id } },
  });
}

/** Approved historical loss, claimed avoided loss and realized difference — three separate figures. */
export function useRcaOutcome(id: string | null) {
  return useRcaDetail(id, 'outcome', async (rcaId, signal) =>
    (await v2.get<RcaOutcomeView, '/api/v2/rcas/{id}/outcome'>('/api/v2/rcas/{id}/outcome', { path: { id: rcaId }, signal })).data,
  );
}

/** Evidence package an event would be linked with now (preview; nothing is stored). */
export function useEventRcaEvidence(eventId: string | null) {
  const tenantId = useV2TenantId();
  return useQuery({
    queryKey: v2Keys.detail(tenantId ?? '-', 'rca-cases', eventId ?? '-', 'event-evidence'),
    enabled: Boolean(tenantId && eventId),
    staleTime: STALE_TIME['rca-cases'],
    queryFn: async ({ signal }) =>
      (await v2.get<EventEvidencePackageView, '/api/v2/production-events/{id}/rca-evidence'>(
        '/api/v2/production-events/{id}/rca-evidence',
        { path: { id: eventId as string }, signal },
      )).data,
  });
}

/** Open recommendations (RCARecommended) for some events, or for the whole scope when `eventIds` is empty. */
export function useRcaRecommendations(eventIds: readonly string[], enabled = true) {
  const tenantId = useV2TenantId();
  const ids = [...eventIds].sort();
  return useQuery({
    queryKey: v2Keys.list(tenantId ?? '-', 'rca-recommendations', { filters: { eventIds: ids } }),
    enabled: Boolean(tenantId) && enabled,
    staleTime: STALE_TIME['rca-recommendations'],
    queryFn: async ({ signal }) =>
      (await v2.get<ListResponse<RcaRecommendationView>, '/api/v2/rca-recommendations'>('/api/v2/rca-recommendations', {
        query: { eventIds: ids.length ? ids : undefined, limit: 200 },
        signal,
      })).data.items,
  });
}
