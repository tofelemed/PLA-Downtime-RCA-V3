import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { DowntimeGroupView } from '@/api/v2/types/reports';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { StartRcaLink } from '@/features/rca/components/start-rca-link';
import { DataTable, StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { DurationText } from '@/features/ux-kit/duration-text';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { type DigitSystem, useCalendarPreference } from '@/lib/dates';
import type { DowntimeBundleResult } from '../hooks/use-downtime-bundle';
import { useCausesBasis } from '../hooks/use-causes-basis';
import { useRcaWindowText } from '../hooks/use-rca-window-text';
import { badActorsHelp } from '../model/bad-actors-help';
import { viewOf, type PageViews } from '../model/bundle-views';
import type { DowntimeFilters } from '../model/downtime-filters';
import { assetStopsHref } from '../model/downtime-links';
import { noPeriodText } from '../model/empty-text';
import { formatCount, formatRatio } from '../model/kpi-display';
import { assetStartRca } from '../model/start-rca-context';
import { ReportCard } from './report-card';
import { LINK_CLASS } from '@/features/ux-kit/link-class';
import { cn } from '@/lib/utils';

interface ActorRow {
  group: DowntimeGroupView;
  stops: string | undefined;
}

interface CellContext {
  digits: DigitSystem;
  filters: DowntimeFilters;
  windowText: string;
}

/** The asset opens its stops in the Event Hub; "No asset" says why it opens nothing (page 15 ruling 21). */
function AssetName({ group, filters }: { group: DowntimeGroupView; filters: DowntimeFilters }) {
  if (group.key === null) {
    return (
      <span>
        <span>{group.label ?? 'No asset'}</span>
        <span className="block text-xs text-muted-foreground">Stops with no asset: no list of their own</span>
      </span>
    );
  }
  return (
    <Link to={assetStopsHref(filters, group.key)} className={cn(LINK_CLASS, 'font-medium')} title="Event Hub: the stops of this asset, same units, window and schedule class">
      {group.label ?? 'Unknown asset'}
      <ExitGlyph />
    </Link>
  );
}

const downtimeOf = (row: ActorRow) => (
  <span data-testid="bad-actor" data-key={row.group.key ?? ''} data-value={row.group.value}>
    <DurationText seconds={row.group.value} />
  </span>
);

const stopsOf = (row: ActorRow, digits: DigitSystem) => (row.stops === undefined ? '—' : formatCount(row.stops, digits));

/** Start investigation in link tone (UI review 3.4), for investigation writers; never on "No asset". */
function startRcaOf(row: ActorRow, { filters, windowText }: CellContext): ReactNode {
  const context = assetStartRca(row.group, filters, windowText);
  return context ? <StartRcaLink flat context={context} label={`Start investigation for ${row.group.label ?? 'this asset'}`} /> : null;
}

const wideColumns = (context: CellContext): DataTableColumn<ActorRow>[] => [
  { id: 'asset', header: 'Asset', cell: (row) => <AssetName group={row.group} filters={context.filters} /> },
  { id: 'downtime', header: 'Downtime', align: 'right', nowrap: true, cell: downtimeOf },
  { id: 'share', header: 'Share', align: 'right', nowrap: true, cell: (row) => formatRatio(row.group.share, 1, context.digits) },
  { id: 'stops', header: 'Stops', align: 'right', nowrap: true, cell: (row) => stopsOf(row, context.digits) },
  { id: 'rca', header: <span className="sr-only">Investigate</span>, headerLabel: 'Investigate', cell: (row) => startRcaOf(row, context) },
];

/** Below 640 px each asset is stacked lines (UI review X16): the asset, its figures named by their columns, Start investigation. */
const stackedColumns = (context: CellContext): DataTableColumn<ActorRow>[] => [
  {
    id: 'asset',
    header: 'Asset',
    cell: (row) => (
      <StackedCell
        testId="bad-actor-stacked"
        lines={[
          { parts: [<AssetName key="asset" group={row.group} filters={context.filters} />] },
          { parts: [<span key="downtime">Downtime {downtimeOf(row)}</span>, `Share ${formatRatio(row.group.share, 1, context.digits)}`, `Stops ${stopsOf(row, context.digits)}`], tone: 'muted', keepWhole: true },
        ]}
        action={startRcaOf(row, context)}
      />
    ),
  },
];

export interface BadActorsProps {
  bundle: DowntimeBundleResult;
  views: PageViews;
  filters: DowntimeFilters;
  /** the page snapshot's status badge (bad actors is Causes › Assets' snapshot card, page 13 ruling 8) */
  status?: ReactNode;
}

/**
 * Downtime by asset (AN01; page 15 rulings 5, 7–9, 18, 21; page 21 Ask S2): downtime per asset, largest first, with the stop count beside
 * it — both from the page snapshot. The breakdown is allocated: where stops of several assets overlap, each moment is
 * shared, so the asset rows add up to the unit downtime (decision 2.7). The title is for screen readers; one help button.
 */
export function BadActors({ bundle, views, filters, status }: BadActorsProps) {
  const { digits } = useCalendarPreference();
  const { canViewMoney } = useCapabilities();
  const windowText = useRcaWindowText(filters);
  const wide = useMediaQuery('(min-width: 640px)', true);
  const basis = useCausesBasis(bundle.data, filters.approvedOnly);
  const duration = viewOf(bundle.data?.data, views.assetDuration);
  const frequency = viewOf(bundle.data?.data, views.assetFrequency);
  const stops = new Map((frequency?.groups ?? []).map((group) => [group.key, group.value]));
  const rows = (duration?.groups ?? []).map((group) => ({ group, stops: stops.get(group.key) }));
  const context = { digits, filters, windowText };
  return (
    <ReportCard
      title="Downtime by asset"
      titleHidden
      testId="bad-actors"
      query={bundle}
      response={bundle.data}
      showMeta={false}
      status={status}
      approvedOnly={filters.approvedOnly}
      emptyText={noPeriodText(bundle.data, 'No asset downtime in this window.')}
      isEmpty={rows.length === 0}
      help={badActorsHelp({ basis, withExport: canViewMoney })}
    >
      <DataTable caption="Downtime by asset" columns={wide ? wideColumns(context) : stackedColumns(context)} rows={rows} getRowKey={(row) => row.group.key ?? 'none'} density="compact" />
    </ReportCard>
  );
}
