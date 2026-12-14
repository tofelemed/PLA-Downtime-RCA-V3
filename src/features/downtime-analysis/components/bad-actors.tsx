import { lazy, Suspense, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { DowntimeGroupView } from '@/api/v2/types/reports';
import { Skeleton } from '@/components/ui/skeleton';
import { StartRcaLink } from '@/features/rca/components/start-rca-link';
import { DataTable, StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { DurationText } from '@/features/ux-kit/duration-text';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import type { DigitSystem } from '@/lib/dates';
import type { DowntimeBundleResult } from '../hooks/use-downtime-bundle';
import { useRcaWindowText } from '../hooks/use-rca-window-text';
import { BAD_ACTORS_HELP } from '../model/bad-actors-help';
import { viewOf, type PageViews } from '../model/bundle-views';
import { incompleteNotice, noticeLines } from '../model/causes-notices';
import type { DowntimeFilters } from '../model/downtime-filters';
import { assetStopsHref } from '../model/downtime-links';
import { noPeriodText } from '../model/empty-text';
import { formatCount, formatRatio } from '../model/kpi-display';
import { assetStartRca } from '../model/start-rca-context';
import { ReportCard } from './report-card';

const ReasonParetoBars = lazy(() => import('./charts/reason-pareto-bars').then((module) => ({ default: module.ReasonParetoBars })));

const ASSET_NOUN = { one: 'asset', many: 'assets' };

interface ActorRow {
  group: DowntimeGroupView;
  stops: string | undefined;
}

interface CellContext {
  digits: DigitSystem;
  filters: DowntimeFilters;
  windowText: string;
}

/** Why "No asset" opens nothing: its name's hover and screen-reader text (one value per cell, owner 13 Dec 2026). */
const NO_ASSET_LIST = 'Stops with no asset: no list of their own';

/** The row's name in the plain table text (the whole row opens, no link look); the link is the keyboard path. */
const NAME_LINK_CLASS = 'rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

/** The asset opens its stops in the Event Hub; "No asset" says why it opens nothing on hover (page 15 ruling 21). */
function AssetName({ group, filters }: { group: DowntimeGroupView; filters: DowntimeFilters }) {
  if (group.key === null) {
    return (
      <span title={NO_ASSET_LIST}>
        {group.label ?? 'No asset'}
        <span className="sr-only">: {NO_ASSET_LIST}</span>
      </span>
    );
  }
  return (
    <Link to={assetStopsHref(filters, group.key)} className={NAME_LINK_CLASS} title="Event Hub: the stops of this asset, same units, window and schedule class">
      {group.label ?? 'Unknown asset'}
    </Link>
  );
}

/** The asset's name beside its bar and in its tooltip, as its table row names it. */
const assetLabel = (group: DowntimeGroupView) => group.label ?? (group.key === null ? 'No asset' : 'Unknown asset');

/** Several rows can come without an asset (e.g. "No asset" and an asset no longer in the register): their label and figure tell them apart. */
const rowKey = (row: ActorRow) => row.group.key ?? `none:${row.group.label ?? ''}:${row.group.value}`;

const downtimeOf = (row: ActorRow) => (
  <span data-testid="bad-actor" data-key={row.group.key ?? ''} data-value={row.group.value}>
    <DurationText seconds={row.group.value} />
  </span>
);

const stopsOf = (row: ActorRow, digits: DigitSystem) => (row.stops === undefined ? '—' : formatCount(row.stops, digits));

/** Start investigation for investigation writers; never on "No asset". */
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

/** The snapshot's asset downtime groups (server order, largest first) and each row with its stop count beside it. */
function actorRowsOf(bundle: DowntimeBundleResult, views: PageViews): { groups: readonly DowntimeGroupView[]; rows: ActorRow[] } {
  const groups = viewOf(bundle.data?.data, views.assetDuration)?.groups ?? [];
  const frequency = viewOf(bundle.data?.data, views.assetFrequency);
  const stops = new Map((frequency?.groups ?? []).map((group) => [group.key, group.value]));
  return { groups, rows: groups.map((group) => ({ group, stops: stops.get(group.key) })) };
}

export interface BadActorsProps {
  bundle: DowntimeBundleResult;
  views: PageViews;
  filters: DowntimeFilters;
  /** the page snapshot's status badge (bad actors is Causes › Assets' snapshot card, page 13 ruling 8) */
  status?: ReactNode;
}

/**
 * Downtime by asset (AN01; owner 13 Dec 2026): downtime per asset, largest first, with the stop count beside it — both
 * from the page snapshot — as the global table, the whole row opening the asset's stops. The breakdown is allocated, so
 * the asset rows add up to the unit downtime (decision 2.7, the "?"). The ten largest assets first as the reasons view's
 * red horizontal bars (owner 14 Dec 2026), a bar doing what its row does. The slim head holds the snapshot's badge, the
 * "?" and ONE "!" (incomplete totals).
 */
export function BadActors({ bundle, views, filters, status }: BadActorsProps) {
  const { digits } = useNumberFormat();
  const navigate = useNavigate();
  const windowText = useRcaWindowText(filters);
  const wide = useMediaQuery('(min-width: 640px)', true);
  const { groups, rows } = actorRowsOf(bundle, views);
  const context = { digits, filters, windowText };
  const notices = noticeLines([incompleteNotice({ response: bundle.data, approvedOnly: filters.approvedOnly, digits })]);
  const openAsset = (group: DowntimeGroupView) => {
    if (group.key !== null) navigate(assetStopsHref(filters, group.key));
  };
  return (
    <ReportCard
      title="Downtime by asset"
      titleHidden
      splitHead
      testId="bad-actors"
      query={bundle}
      response={bundle.data}
      status={status}
      notices={notices}
      emptyText={noPeriodText(bundle.data, 'No asset downtime in this window.')}
      isEmpty={rows.length === 0}
      help={BAD_ACTORS_HELP}
    >
      <Suspense fallback={<Skeleton className="h-72 w-full" />}>
        <ReasonParetoBars groups={groups} unit="s" nameOf={assetLabel} labelOf={assetLabel} onBar={openAsset} noun={ASSET_NOUN} />
      </Suspense>
      <DataTable
        caption="Downtime by asset"
        columns={wide ? wideColumns(context) : stackedColumns(context)}
        rows={rows}
        getRowKey={rowKey}
        density="compact"
        onRowClick={(row) => openAsset(row.group)}
        canActivateRow={(row) => row.group.key !== null}
        rowsHaveLink
      />
    </ReportCard>
  );
}
