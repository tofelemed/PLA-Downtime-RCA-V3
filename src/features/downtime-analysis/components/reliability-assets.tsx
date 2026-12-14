import { useNavigate } from 'react-router-dom';
import type { KpiAggregateView, ReliabilityRowView } from '@/api/v2/types/reports';
import { useReliabilityReport } from '@/api/v2/queries/reports';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { DurationText } from '@/features/ux-kit/duration-text';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import type { DigitSystem } from '@/lib/dates';
import { reportBase, type DowntimeFilters } from '../model/downtime-filters';
import { assetStopsHref } from '../model/downtime-links';
import { formatCount, reasonText, REPAIR_COLUMNS } from '../model/kpi-display';
import { ReportCard } from './report-card';

type AssetRow = ReliabilityRowView & { assetId: string };

const [MTTR_COLUMN] = REPAIR_COLUMNS;

/** The server sent unit rows but none for an asset (no asset-level figures in the window). */
const NO_ASSETS = 'No asset figures for these dates';

/** A server figure as a duration; "—" when it has none, the server's reason on hover ("No failures in the window"). */
function figureOf(view: KpiAggregateView) {
  if (view.value !== null) return <DurationText seconds={view.value} />;
  return <span title={reasonText(view.reason) ?? undefined}>—</span>;
}

const exposureOf = (row: AssetRow) => (row.exposureSeconds === null ? '—' : <DurationText seconds={row.exposureSeconds} />);

/** Asset · Unit · Failures · MTBF · MTTR (its full name) · Exposure: one server value per cell, "—" when missing. */
function assetColumns(unitName: (id: string) => string, digits: DigitSystem): DataTableColumn<AssetRow>[] {
  return [
    { id: 'asset', header: 'Asset', cell: (row) => <span data-testid="reliability-asset-row" data-asset-id={row.assetId}>{row.label ?? '—'}</span> },
    { id: 'unit', header: 'Unit', nowrap: true, cell: (row) => unitName(row.unitId) },
    { id: 'failures', header: 'Failures', align: 'right', cell: (row) => formatCount(row.failures, digits) },
    { id: 'mtbf', header: 'MTBF', align: 'right', nowrap: true, cell: (row) => figureOf(row.mtbf) },
    { id: 'mttr', header: MTTR_COLUMN.title, align: 'right', nowrap: true, cell: (row) => figureOf(MTTR_COLUMN.view(row)) },
    { id: 'exposure', header: <span title="The unit’s run time in the window: the operating time MTBF is measured over">Exposure</span>, headerLabel: 'Exposure', align: 'right', nowrap: true, cell: exposureOf },
  ];
}

const isAssetRow = (row: ReliabilityRowView): row is AssetRow => row.assetId !== null;

/**
 * Reliability by asset (owner 14 Dec 2026): the per-asset rows the reliability report already sends, as the global table
 * — asset, unit, failures, MTBF, mean active repair time and the exposure (the asset's unit's run time), each the
 * server's figure. The whole row opens that asset's stops in the Event Hub with the same units and window (its stops,
 * not a failure list: downtime-sme D5). Nothing is added up. Shown once the report has unit rows (the card above states
 * loading, errors, an empty window, the status and the notices of the same report); no asset row → its own empty text.
 */
export function ReliabilityAssets({ filters }: { filters: DowntimeFilters }) {
  const env = useEventHubEnv();
  const navigate = useNavigate();
  const { digits } = useNumberFormat();
  const query = useReliabilityReport(reportBase(filters), env.timezone);
  const rows = (query.data?.data.assets ?? []).filter(isAssetRow);
  if (!query.data?.data.units.length) return null;
  return (
    <ReportCard title="By asset" splitHead testId="reliability-assets" query={query} response={query.data} isEmpty={rows.length === 0} emptyText={NO_ASSETS}>
      <DataTable
        caption="Reliability by asset"
        columns={assetColumns(env.unitName, digits)}
        rows={rows}
        getRowKey={(row) => row.assetId}
        scrollable
        density="compact"
        onRowClick={(row) => navigate(assetStopsHref(filters, row.assetId))}
        rowLabel={(row) => `Event Hub: the stops of ${row.label ?? 'this asset'}`}
      />
    </ReportCard>
  );
}
