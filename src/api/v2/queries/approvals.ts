import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { approvalCountKey, removeDecidedApproval } from './approval-inbox-cache';
import { v2Request } from '../client';
import type { ApprovalInboxCount, ApprovalItem } from '../types/approvals';
import type { ChangeNotice } from './invalidation';
import { usePagedQuery } from './use-paged-query';
import { useV2Command } from './use-v2-command';
import { useV2TenantId } from './use-v2-tenant';
import { approvalCommand, type ApprovalDecision } from '@/features/approvals/approval-command';

/**
 * `decidable`: only records the caller may decide (filtered on the server, so pages stay complete). `unitId`: the header
 * unit, whose records and the plant-wide ones the server keeps.
 */
export function useApprovalInbox(kind?: string, decidable = false, unitId?: string) {
  const only = decidable ? 'true' : undefined;
  const inbox = usePagedQuery<ApprovalItem>({ resource: 'close', path: '/approval-inbox', query: { kind, decidable: only, unitId }, key: { filters: { kind: 'approval-inbox', workflow: kind, decidable: only, unitId } }, refetchInterval: 60_000 });
  const { pageIndex, first } = inbox.pager;
  const empty = inbox.rows.length === 0;
  useEffect(() => { if (pageIndex > 0 && empty) first(); }, [pageIndex, empty, first]);
  return inbox;
}
/**
 * The header badge: how many records the caller may decide, from the count-only read (one aggregate query on the
 * server, never the inbox rows). Polled every 60 s, only while the tab is visible.
 */
export function useApprovalInboxCount() {
  const tenantId = useV2TenantId();
  return useQuery({
    queryKey: approvalCountKey(tenantId ?? '-', 'true'),
    enabled: Boolean(tenantId),
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
    queryFn: async ({ signal }) => (await v2Request<ApprovalInboxCount>({ method: 'GET', path: '/approval-inbox/count', query: { decidable: 'true' }, signal })).data,
  });
}
/** A loss accounting decision also refreshes the plant settings and the periods it re-accounts (it is decided here since owner D28, 62.8). */
const LOSS_ACCOUNTING_RESOURCE = 'loss-accounting/versions';
export function useApprovalDecision() {
  const tenantId = useV2TenantId();
  const client = useQueryClient();
  return useV2Command<ApprovalDecision, unknown>({
    run: async ({ input, idempotencyKey }) => {
      const result = await v2Request<unknown>({ method: 'POST', ...approvalCommand(input), idempotencyKey });
      if (tenantId) await removeDecidedApproval(client, tenantId, input.item);
      return result.data;
    },
    changes: (input) => {
      if (!tenantId) return null;
      const decision: ChangeNotice = { tenantId, entityType: 'approval_decision', window: null };
      return input.item.resource === LOSS_ACCOUNTING_RESOURCE ? [decision, { tenantId, entityType: 'loss_accounting' }] : decision;
    },
    retries: 0,
  });
}
