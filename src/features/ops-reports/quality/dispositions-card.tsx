import { useQualityDispositions } from '@/api/v2/queries/ops-reports';
import type { DispositionGroupView, QualityDispositionsView } from '@/api/v2/types/ops-reports';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { ReportCard } from '@/features/pla-analytics/components/report-card';
import { scopeBase, type AnalyticsScope } from '@/features/pla-analytics/model/analytics-scope';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { DISPOSITION_CLASS_LABELS, DISPOSITION_STATE_LABELS } from '@/features/ux-kit/disposition-labels';
import { NumberText } from '@/features/ux-kit/number-text';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { useReportColumns } from '@/features/pla-analytics/reports/report-columns';
import { formatShortDateTime, useCalendarPreference } from '@/lib/dates';

const COLUMNS: Array<DataTableColumn<DispositionGroupView>> = [
  { id: 'class', header: 'Class', cell: (g) => <span data-testid="disposition-group">{DISPOSITION_CLASS_LABELS[g.dispositionClass] ?? g.dispositionClass}</span> },
  { id: 'state', header: 'Decision', cell: (g) => DISPOSITION_STATE_LABELS[g.state] ?? g.state },
  { id: 'product', header: 'Product', cell: (g) => g.productCode ?? 'Not recorded' },
  { id: 'lots', header: 'Lots', align: 'right', cell: (g) => <NumberText value={g.lots} /> },
  { id: 'quantity', header: 'Quantity', align: 'right', nowrap: true, cell: (g) => <><NumberText value={g.quantity} fractionDigits={1} /> {g.uom}</> },
];

/** "2 lots wait for a quality decision (oldest since 1 Nov 07:30)." — the card's "!" (owner P01 D4); null when none waits. */
function usePendingText(data: QualityDispositionsView | undefined, timeZone: string): string | null {
  const pref = useCalendarPreference();
  const { number } = useNumberFormat();
  if (!data || data.pending === 0) return null;
  const oldest = data.oldestPendingAt ? ` (oldest since ${formatShortDateTime(data.oldestPendingAt, { timeZone, ...pref })})` : '';
  return `${number(data.pending)} ${data.pending === 1 ? 'lot waits' : 'lots wait'} for a quality decision${oldest}.`;
}

/** Lot dispositions of the window (R4): what quality decided per class and product; what still waits is the card's "!". Stacked below 640 px. */
export function DispositionsCard({ scope }: { scope: AnalyticsScope }) {
  const env = useEventHubEnv();
  const columns = useReportColumns(COLUMNS);
  const query = useQualityDispositions(scopeBase(scope), env.timezone);
  const data = query.data;
  const state = dataStateOf(query, { isEmpty: data !== undefined && data.groups.length === 0 });
  const pending = usePendingText(data, env.timezone);
  return (
    <ReportCard title="Lot dispositions" testId="quality-dispositions" titleAside={pending ? <WarnGlyph text={pending} testId="quality-pending" /> : undefined}>
      <DataState state={state} error={query.error} detail={state === 'empty' ? 'No lot dispositions for lots produced on these dates.' : undefined} onRetry={() => void query.refetch()}>
        <DataTable caption="Lot dispositions" columns={columns} rows={data?.groups ?? []} getRowKey={(g) => `${g.dispositionClass}|${g.state}|${g.productId ?? '-'}|${g.uom}`} density="compact" />
      </DataState>
    </ReportCard>
  );
}
