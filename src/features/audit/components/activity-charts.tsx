import { lazy, Suspense } from 'react';
import type { useAuditSummary } from '@/api/v2/queries/administration-audit';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/features/ux-kit/controls/button';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';

/** The chart module loads only when the charts are opened. */
const AuditCharts = lazy(() => import('./audit-charts').then((module) => ({ default: module.AuditCharts })));

type AuditSummaryQuery = ReturnType<typeof useAuditSummary>;

/** What the window's total holds, on hover: every entry, while the list below may leave sign-ins and views out (63.3). */
const TOTAL_HOVER = 'Every entry in the window, sign-ins and views included';

/** "· 2,206 entries" beside the Entry list title (owner 16 Dec 2026): the server's total of the window. */
export function ActivityTotal({ summary }: { summary: AuditSummaryQuery }) {
  const { number } = useNumberFormat();
  if (!summary.data) return null;
  return (
    <span className="text-[13px] tabular-nums text-muted-foreground" title={TOTAL_HOVER} data-testid="audit-total">
      {`· ${number(summary.data.total)} entries`}
    </span>
  );
}

/** "Show charts" / "Hide charts", grey, in the Entry list's head. */
export function ChartsToggle({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  return (
    <Button variant="secondary" aria-expanded={open} onClick={onToggle}>
      {open ? 'Hide charts' : 'Show charts'}
    </Button>
  );
}

/** The window's three charts inside the Entry list card, above its filters (page 63 D4-C, owner 16 Dec 2026). */
export function ActivityCharts({ summary }: { summary: AuditSummaryQuery }) {
  const data = summary.data;
  return (
    <div data-testid="audit-activity">
      <DataState state={dataStateOf(summary, { isEmpty: data?.total === 0 })} error={summary.error} onRetry={() => void summary.refetch()} detail="Nothing was recorded in this window.">
        <Suspense fallback={<Skeleton className="h-72 w-full" />}>{data && <AuditCharts summary={data} />}</Suspense>
      </DataState>
    </div>
  );
}
