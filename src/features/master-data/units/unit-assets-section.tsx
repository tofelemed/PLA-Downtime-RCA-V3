import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/features/ux-kit/controls/button';
import { DataTable, StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { Section, withReturnTo } from '@/features/ux-kit/page-layout';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { ActionIcon } from '@/lib/icons';
import type { MasterAssetView } from '../api/master-data-types';
import { ASSETS } from '../api/record-resource';
import { useRecordPage } from '../api/use-record-queries';
import { CriticalityBadge } from '../assets/asset-cells';
import { NotSet } from '../components/not-set';

const NOT_SET = <NotSet />;
/** Criticality is the plant's classification: a neutral badge (R-1), "Not set" when empty. */
const criticalityOf = (asset: MasterAssetView) => (asset.criticality ? <CriticalityBadge value={asset.criticality} /> : NOT_SET);
const codeOf = (asset: MasterAssetView) => <span className="font-mono">{asset.code}</span>;

function columnsOf(wide: boolean): DataTableColumn<MasterAssetView>[] {
  if (!wide) {
    const lines = (asset: MasterAssetView) => [
      { parts: [asset.name] },
      { parts: asset.assetType ? [codeOf(asset), asset.assetType] : [codeOf(asset)], tone: 'muted' as const, keepWhole: true },
      { parts: [], badge: asset.criticality ? criticalityOf(asset) : undefined },
    ];
    return [{ id: 'asset', header: 'Asset', cell: (asset) => <StackedCell lines={lines(asset)} /> }];
  }
  return [
    { id: 'code', header: 'Code', cell: codeOf, nowrap: true },
    { id: 'name', header: 'Name', cell: (asset) => asset.name },
    { id: 'type', header: 'Type', cell: (asset) => asset.assetType ?? NOT_SET },
    { id: 'criticality', header: 'Criticality', cell: criticalityOf },
  ];
}

/**
 * The active assets under one unit (owner 14 Dec 2026): a framed card on the shared table, the whole row opening the
 * asset; "New asset" (sm, grey) pre-set to the unit; saving or cancelling there comes back here.
 */
export function UnitAssetsSection({ unitId, canAdd }: { unitId: string; canAdd: boolean }) {
  const navigate = useNavigate();
  const assets = useRecordPage<MasterAssetView>(ASSETS, { unitIds: unitId, status: 'active', sort: 'code' });
  const wide = useMediaQuery('(min-width: 640px)', true);
  // the asset pages return here (Back, Cancel), not to the asset list (SETUP_UX_FIXES Phase 3)
  const here = `/master-data/units/${unitId}`;
  const add = canAdd ? (
    <Button size="sm" variant="secondary" asChild>
      <Link to={withReturnTo(`/master-data/assets/new?unitId=${unitId}`, here)}>
        <ActionIcon.add aria-hidden="true" />
        New asset
      </Link>
    </Button>
  ) : undefined;
  return (
    <Section framed title="Assets of this unit" actions={add} attributes={{ 'data-testid': 'unit-assets-card' }}>
      <DataTable
        caption="Assets of this unit"
        columns={columnsOf(wide)}
        rows={assets.rows}
        getRowKey={(asset) => asset.id}
        onRowClick={(asset) => navigate(withReturnTo(`/master-data/assets/${asset.id}`, here))}
        rowLabel={(asset) => `Open asset ${asset.name}`}
        pager={assets.pager}
        status={assets.status}
        empty={{ title: 'No assets', text: 'This unit has no active assets.' }}
      />
    </Section>
  );
}
