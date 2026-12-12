import { lazy, Suspense, useState } from 'react';
import type { useAuditSummary } from '@/api/v2/queries/administration-audit';
import { Button } from '@/features/ux-kit/controls/button';
import { Skeleton } from '@/components/ui/skeleton';
import { usePlantDates } from '@/features/admin/shared/use-plant-dates';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Section } from '@/features/ux-kit/page-layout';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { activityHelp } from '../model/audit-help';

/** The chart module loads only when the charts are opened. */
const AuditCharts = lazy(() => import('./audit-charts').then((module) => ({ default: module.AuditCharts })));

/**
 * Activity of the period (page 63 ruling 4): the server's total, its only place, as "2,206 entries in this period, sign-ins
 * and views included";
 * "Show charts" opens the three charts as designed (D4-C).
 */
export function ActivityCard({ summary }: { summary: ReturnType<typeof useAuditSummary> }) {
  const [open, setOpen] = useState(false);
  const { number } = useNumberFormat();
  const dates = usePlantDates();
  const data = summary.data;
  const toggle = (
    <Button variant="outline" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
      {open ? 'Hide charts' : 'Show charts'}
    </Button>
  );
  return (
    <Section framed title="Activity" actions={toggle} help={activityHelp(data ? dates.dateTime(data.asOf) : null)} attributes={{ 'data-testid': 'audit-activity' }}>
      {/* the count holds every entry of the period, while the list below may leave sign-ins and views out (UI review 63.3) */}
      {data && <p className="text-sm">{`${number(data.total)} entries in this period, sign-ins and views included`}</p>}
      {open && (
        <DataState state={dataStateOf(summary, { isEmpty: data?.total === 0 })} error={summary.error} onRetry={() => void summary.refetch()} detail="Nothing was recorded in this period.">
          <Suspense fallback={<Skeleton className="h-72 w-full" />}>{data && <AuditCharts summary={data} />}</Suspense>
        </DataState>
      )}
    </Section>
  );
}
