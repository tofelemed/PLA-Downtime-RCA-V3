import { Link } from 'react-router-dom';
import { Button } from '@/features/ux-kit/controls/button';
import { DataTable, StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { Section, withReturnTo } from '@/features/ux-kit/page-layout';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { ActionIcon } from '@/lib/icons';
import type { MasterAssetView } from '../api/master-data-types';
import { ASSETS } from '../api/record-resource';
import { usePrefetchRecord, useRecordPage } from '../api/use-record-queries';
import { RecordLink } from '../components/record-link';
import { unitAssetsHelp } from './unit-help';

const notSet = <span className="text-muted-foreground">Not set</span>;
/** Criticality is the plant's classification: a neutral badge (R-1), "Not set" when empty. */
const criticalityOf = (asset: MasterAssetView) => (asset.criticality ? <StatusBadge tone="neutral">{asset.criticality}</StatusBadge> : notSet);
const codeOf = (asset: MasterAssetView) => <span className="font-mono">{asset.code}</span>;

function columnsOf(wide: boolean, link: (asset: MasterAssetView) => JSX.Element): DataTableColumn<MasterAssetView>[] {
  if (!wide) {
    const lines = (asset: MasterAssetView) => [
      { parts: [link(asset)], tone: 'strong' as const },
      { parts: asset.assetType ? [codeOf(asset), asset.assetType] : [codeOf(asset)], tone: 'muted' as const, keepWhole: true },
      { parts: [], badge: asset.criticality ? criticalityOf(asset) : undefined },
    ];
    return [{ id: 'asset', header: 'Asset', cell: (asset) => <StackedCell lines={lines(asset)} /> }];
  }
  return [
    { id: 'code', header: 'Code', cell: codeOf, nowrap: true },
    { id: 'name', header: 'Name', cell: link },
    { id: 'type', header: 'Type', cell: (asset) => asset.assetType ?? notSet },
    { id: 'criticality', header: 'Criticality', cell: criticalityOf },
  ];
}

/**
 * The active assets under one unit (page 46 ruling 8): a framed card with "Add asset" pre-set to the unit and one help;
 * monospace codes, criticality as a neutral badge, "Not set"; one stacked column below 640 px.
 */
export function UnitAssetsSection({ unitId, canAdd }: { unitId: string; canAdd: boolean }) {
  const assets = useRecordPage<MasterAssetView>(ASSETS, { unitIds: unitId, status: 'active', sort: 'code' });
  const prefetch = usePrefetchRecord(ASSETS);
  const wide = useMediaQuery('(min-width: 640px)', true);
  // the asset pages return here (Back, Cancel), not to the asset list (SETUP_UX_FIXES Phase 3)
  const here = `/master-data/units/${unitId}`;
  const link = (asset: MasterAssetView) => (
    <RecordLink to={withReturnTo(`/master-data/assets/${asset.id}`, here)} onPrefetch={() => prefetch(asset.id)}>
      {asset.name}
    </RecordLink>
  );
  const add = canAdd ? (
    <Button size="sm" variant="outline" asChild>
      <Link to={withReturnTo(`/master-data/assets/new?unitId=${unitId}`, here)}>
        <ActionIcon.add aria-hidden="true" />
        Add asset
      </Link>
    </Button>
  ) : undefined;
  return (
    <Section framed title="Assets of this unit" actions={add} help={unitAssetsHelp()} attributes={{ 'data-testid': 'unit-assets-card' }}>
      <DataTable
        caption="Assets of this unit"
        columns={columnsOf(wide, link)}
        rows={assets.rows}
        getRowKey={(asset) => asset.id}
        pager={assets.pager}
        status={assets.status}
        empty={{ title: 'No assets', text: 'This unit has no active assets.' }}
      />
    </Section>
  );
}
