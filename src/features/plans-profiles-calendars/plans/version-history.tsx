import { useLocation } from 'react-router-dom';
import { usePlanVersions } from '@/api/v2/queries/plans';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import { DataTable } from '@/features/ux-kit/data-table';
import { QUANTITY_DIGITS } from '@/features/ux-kit/format/units';
import { useUserNames } from '@/features/ux-kit/labels';
import { Section } from '@/features/ux-kit/page-layout';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { planHistoryHelp } from '../model/plan-page-help';
import { inForceOf } from '../model/plan-version-facts';
import { historyColumns, historyStackedColumns, type HistoryContext } from './history-columns';

/** This page's address showing version `n` (other parameters, the list's `back` included, kept). */
function useVersionHref(): (version: number) => string {
  const { pathname, search } = useLocation();
  return (version) => {
    const params = new URLSearchParams(search);
    params.set('version', String(version));
    return `${pathname}?${params.toString()}`;
  };
}

/**
 * The Version history card (page 34 ruling 14): every version newest first with its state, content, approval,
 * replaced version and reasons, "Open" on each other version; the row named by `#plan-version-<n>` (the approval
 * inbox's link) is highlighted by the app's highlight target. Its own error and Retry.
 */
export function VersionHistory({ planId, timezone, shown }: { planId: string; timezone: string; shown: number }) {
  const versions = usePlanVersions(planId);
  const users = useUserNames();
  const { decimal } = useNumberFormat();
  const hrefOf = useVersionHref();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const items = flattenPages(versions.data?.pages);
  const ctx: HistoryContext = {
    timezone,
    nameOf: users.nameOf,
    figure: (value) => decimal(value, QUANTITY_DIGITS),
    numberOf: new Map(items.map((v) => [v.id, v.version])),
    shown,
    hrefOf,
    withApprovalReason: items.some((v) => Boolean(v.approvalReason)),
    inForce: inForceOf(items),
    sameContent: items.every((v) => v.basis === items[0].basis && v.distribution === items[0].distribution),
  };
  return (
    <Section framed title="Version history" help={planHistoryHelp()} attributes={{ 'data-testid': 'version-history' }}>
      <DataTable
        caption="Plan versions"
        columns={wide ? historyColumns(ctx) : historyStackedColumns(ctx)}
        rows={items}
        getRowKey={(v) => v.id}
        getRowAnchor={(v) => `plan-version-${v.version}`}
        status={{ isLoading: versions.isLoading, isError: versions.isError, error: versions.error, onRetry: () => void versions.refetch() }}
        empty={{ text: 'No versions yet.' }}
        density="compact"
      />
    </Section>
  );
}
