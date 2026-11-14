import { useQualityDispositions } from '@/api/v2/queries/ops-reports';
import type { DispositionGroupView } from '@/api/v2/types/ops-reports';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { ReportCard } from '@/features/pla-analytics/components/report-card';
import { scopeBase, type AnalyticsScope } from '@/features/pla-analytics/model/analytics-scope';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { DISPOSITION_CLASS_LABELS, DISPOSITION_STATE_LABELS } from '@/features/ux-kit/disposition-labels';
import { NumberText } from '@/features/ux-kit/number-text';
import { PlantTime } from '@/features/ux-kit/plant-time';
import { useReportColumns } from '@/features/pla-analytics/reports/report-columns';
import { cardHelpOf } from '@/features/pla-analytics/reports/report-help';
import { OPS_REPORT_HELP } from '../model/ops-report-help';

const COLUMNS: Array<DataTableColumn<DispositionGroupView>> = [
  { id: 'class', header: 'Class', cell: (g) => <span data-testid="disposition-group">{DISPOSITION_CLASS_LABELS[g.dispositionClass] ?? g.dispositionClass}</span> },
  { id: 'state', header: 'Decision', cell: (g) => DISPOSITION_STATE_LABELS[g.state] ?? g.state },
  { id: 'product', header: 'Product', cell: (g) => g.productCode ?? 'Not recorded' },
  { id: 'lots', header: 'Lots', align: 'right', cell: (g) => <NumberText value={g.lots} /> },
  { id: 'quantity', header: 'Quantity', align: 'right', nowrap: true, cell: (g) => <><NumberText value={g.quantity} fractionDigits={1} /> {g.uom}</> },
];

/** Lot dispositions of the window (R4): what quality decided per class and product, and what still waits; stacked below 640 px. */
export function DispositionsCard({ scope }: { scope: AnalyticsScope }) {
  const env = useEventHubEnv();
  const columns = useReportColumns(COLUMNS);
  const query = useQualityDispositions(scopeBase(scope), env.timezone);
  const data = query.data;
  const state = dataStateOf(query, { isEmpty: data !== undefined && data.groups.length === 0 });
  return (
    <ReportCard title="Lot dispositions" testId="quality-dispositions" help={cardHelpOf(OPS_REPORT_HELP.dispositions)}>
        {data && data.pending > 0 && (
          <p className="text-sm" data-testid="quality-pending">
            <NumberText value={data.pending} /> {data.pending === 1 ? 'lot waits' : 'lots wait'} for a quality decision
            {data.oldestPendingAt && (
              <>
                {' '}(oldest since <PlantTime iso={data.oldestPendingAt} tz={env.timezone} short />)
              </>
            )}
            .
          </p>
        )}
      <DataState state={state} error={query.error} detail={state === 'empty' ? 'No lot dispositions for lots produced on these dates.' : undefined} onRetry={() => void query.refetch()}>
        <DataTable caption="Lot dispositions" columns={columns} rows={data?.groups ?? []} getRowKey={(g) => `${g.dispositionClass}|${g.state}|${g.productId ?? '-'}|${g.uom}`} density="compact" />
      </DataState>
    </ReportCard>
  );
}
