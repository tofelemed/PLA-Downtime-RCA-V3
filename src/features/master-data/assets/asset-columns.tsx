import { StackedCell, type DataTableColumn, type StackedLine } from '@/features/ux-kit/data-table';
import type { MasterAssetView } from '../api/master-data-types';
import { RecordLink } from '../components/record-link';
import { RecordStatusBadge } from '../components/record-status-badge';
import { NotSet } from '../components/not-set';
import { CriticalityBadge } from './asset-cells';
import { codeNameLabel } from '@/features/ux-kit/format/code-name';

type Column = DataTableColumn<MasterAssetView>;

export interface AssetColumnContext {
  /** the Unit column only across units (one unit chosen: it would repeat the band on every row) */
  showUnit: boolean;
  /** the Status column only with "Active and retired" */
  showStatus: boolean;
  /** from 640 px the wide table, below it one stacked column */
  wide: boolean;
  unitName: (unitId: string) => string;
  /** warms the asset's page on hover or focus */
  prefetch: (assetId: string) => void;
}

const NOT_SET = <NotSet />;
const assetPath = (asset: MasterAssetView) => `/master-data/assets/${asset.id}`;

/** From 640 px: today's columns in today's order (page 47 ruling 6), the code as an identifier, "Not set" for absence. */
function wideColumns(context: AssetColumnContext): Column[] {
  const columns: Column[] = [
    { id: 'code', header: 'Code', nowrap: true, cell: (asset) => <span className="font-mono text-xs">{asset.code}</span> },
    { id: 'name', header: 'Name', cell: (asset) => <RecordLink to={assetPath(asset)} onPrefetch={() => context.prefetch(asset.id)}>{asset.name}</RecordLink> },
  ];
  if (context.showUnit) columns.push({ id: 'unit', header: 'Unit', cell: (asset) => context.unitName(asset.unitId) });
  columns.push(
    { id: 'type', header: 'Type', cell: (asset) => asset.assetType ?? NOT_SET },
    { id: 'criticality', header: 'Criticality', cell: (asset) => (asset.criticality ? <CriticalityBadge value={asset.criticality} /> : NOT_SET) },
  );
  if (context.showStatus) columns.push({ id: 'status', header: 'Status', nowrap: true, cell: (asset) => <RecordStatusBadge retired={asset.retiredAt !== null} /> });
  return columns;
}

/** The badges of the third line: the criticality (or "Criticality not set") and, with "Active and retired", the status. */
function badgesOf(asset: MasterAssetView, showStatus: boolean) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      {asset.criticality ? <CriticalityBadge value={asset.criticality} /> : <span className="text-muted-foreground">Criticality not set</span>}
      {showStatus && <RecordStatusBadge retired={asset.retiredAt !== null} />}
    </span>
  );
}

/** Below 640 px (ruling 7): "Name · CODE" as the row's link; the unit (across units) and type; the badges. */
function stackedLines(asset: MasterAssetView, context: AssetColumnContext): StackedLine[] {
  const facts = [context.showUnit ? context.unitName(asset.unitId) : null, asset.assetType].filter((fact): fact is string => Boolean(fact));
  return [
    { parts: [<RecordLink key="name" to={assetPath(asset)} onPrefetch={() => context.prefetch(asset.id)}>{codeNameLabel(asset)}</RecordLink>] },
    { parts: facts, tone: 'muted' },
    { parts: [], badge: badgesOf(asset, context.showStatus) },
  ];
}

/** The asset list's columns: the wide table from 640 px, one stacked column below (no sideways scroll at 390). */
export function assetColumns(context: AssetColumnContext): Column[] {
  if (context.wide) return wideColumns(context);
  return [{ id: 'asset', header: 'Asset', cell: (asset) => <StackedCell testId="asset-stacked" lines={stackedLines(asset, context)} /> }];
}
