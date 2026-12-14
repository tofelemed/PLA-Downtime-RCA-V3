import { lazy, Suspense, useState } from 'react';
import type { useAuditSummary } from '@/api/v2/queries/administration-audit';
import { Button } from '@/features/ux-kit/controls/button';
import { Skeleton } from '@/components/ui/skeleton';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Section } from '@/features/ux-kit/page-layout';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { activityHelp } from '../model/audit-help';

/** The chart module loads only when the charts are opened. */
const AuditCharts = lazy(() => import('./audit-charts').then((module) => ({ default: module.AuditCharts })));

/** What the window's total holds, on hover: every entry, while the list below may leave sign-ins and views out (63.3). */
const TOTAL_HOVER = 'Every entry in the window, sign-ins and views included';

/**
 * Activity of the window (page 63 ruling 4, owner 14 Dec 2026): the server's total in the card head ("2,206 entries",
 * what it holds on hover); "Show charts" (small, grey) opens the three charts as designed (D4-C).
 */
export function ActivityCard({ summary }: { summary: ReturnType<typeof useAuditSummary> }) {
  const [open, setOpen] = useState(false);
  const { number } = useNumberFormat();
  const data = summary.data;
  const toggle = (
    <Button size="sm" variant="secondary" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
      {open ? 'Hide charts' : 'Show charts'}
    </Button>
  );
  const total = data ? (
    <span className="text-[13px] tabular-nums" title={TOTAL_HOVER} data-testid="audit-total">
      {`${number(data.total)} entries`}
    </span>
  ) : undefined;
  return (
    // charts closed: the card is its head alone (no empty body under it)
    <Section framed title="Activity" titleAside={total} actions={toggle} help={activityHelp()} actionsBesideHelp className="[&>div:empty]:hidden" attributes={{ 'data-testid': 'audit-activity' }}>
      {open && (
        <DataState state={dataStateOf(summary, { isEmpty: data?.total === 0 })} error={summary.error} onRetry={() => void summary.refetch()} detail="Nothing was recorded in this window.">
          <Suspense fallback={<Skeleton className="h-72 w-full" />}>{data && <AuditCharts summary={data} />}</Suspense>
        </DataState>
      )}
    </Section>
  );
}
