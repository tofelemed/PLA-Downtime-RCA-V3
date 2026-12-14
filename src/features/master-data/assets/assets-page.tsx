import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/features/ux-kit/controls/button';
import { DataTable } from '@/features/ux-kit/data-table';
import { useUnitNames } from '@/features/ux-kit/labels';
import { Section } from '@/features/ux-kit/page-layout';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { ActionIcon } from '@/lib/icons';
import type { MasterAssetView } from '../api/master-data-types';
import { ASSETS } from '../api/record-resource';
import { useRecordPage } from '../api/use-record-queries';
import { listQueryOf, useListFilters } from '../hooks/use-list-filters';
import { useMasterDataWriter } from '../hooks/use-master-data-writer';
import { ListFilterFields } from '../plant-equipment/list-filters';
import { PlantEquipmentPage } from '../plant-equipment/plant-equipment-page';
import { assetColumns } from './asset-columns';

/** The unit scope in the URL (`?unitId=`), so reload, Back and "Add asset" keep it. */
function useUnitParam(): [string, (next: string) => void] {
  const [params, setParams] = useLatestSearchParams();
  const set = (next: string) =>
    setParams((current) => {
      const copy = new URLSearchParams(current);
      if (next) copy.set('unitId', next);
      else copy.delete('unitId');
      return copy;
    }, { replace: true });
  return [params.get('unitId') ?? '', set];
}

/** "New asset" at the right end of the assets card head (small, primary), pre-set to the chosen unit. */
function NewAsset({ unitId }: { unitId: string }) {
  return (
    <Button asChild size="sm">
      <Link to={unitId ? `/master-data/assets/new?unitId=${unitId}` : '/master-data/assets/new'}>
        <ActionIcon.add aria-hidden="true" />
        New asset
      </Link>
    </Button>
  );
}

/**
 * `/master-data/assets` (Configuration › Plant & equipment › Assets, owner 14 Dec 2026): the tabs top right; one card
 * whose head holds its four filters on the left (search, unit, status, sort; all in the URL) and "New asset" at the right
 * end; the plant's assets, 20 per keyset page, the whole row opening the asset. Master-data administrators and the server's master-data
 * writers (manager approvers, Ask 47.2) open it.
 */
export function AssetsPage() {
  const navigate = useNavigate();
  const { filters, update } = useListFilters();
  const [unitId, setUnit] = useUnitParam();
  const canWrite = useMasterDataWriter();
  const assets = useRecordPage<MasterAssetView>(ASSETS, { ...listQueryOf(filters), ...(unitId ? { unitIds: unitId } : {}) });
  const units = useUnitNames();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const columns = assetColumns({ showUnit: !unitId, showStatus: filters.status === 'all', wide, unitName: units.nameOf });
  const filterFields = <ListFilterFields label="Assets filters" filters={filters} onChange={update} searchLabel="Search assets" unit={{ unitId, onChange: setUnit }} testId="assets-band" />;
  return (
    <PlantEquipmentPage alsoAllowed={canWrite}>
      <Section framed title="Assets" titleAside={filterFields} actions={canWrite ? <NewAsset unitId={unitId} /> : undefined} attributes={{ 'data-testid': 'assets-card' }}>
        <DataTable
          caption="Assets"
          columns={columns}
          rows={assets.rows}
          getRowKey={(asset) => asset.id}
          onRowClick={(asset) => navigate(`/master-data/assets/${asset.id}`)}
          rowLabel={(asset) => `Open asset ${asset.name}`}
          pager={assets.pager}
          status={assets.status}
          empty={{ title: 'No assets', text: filters.q || unitId ? 'No asset matches the filters.' : 'This plant has no assets with this status yet.' }}
        />
      </Section>
    </PlantEquipmentPage>
  );
}
