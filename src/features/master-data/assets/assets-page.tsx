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
import { usePrefetchRecord, useRecordPage } from '../api/use-record-queries';
import { ListBand } from '../components/list-band';
import { MasterDataLayout } from '../components/master-data-layout';
import { UnitScopeField } from '../components/unit-scope-field';
import { useUnitScope } from '../components/use-unit-scope';
import { listQueryOf, useListFilters } from '../hooks/use-list-filters';
import { useMasterDataWriter } from '../hooks/use-master-data-writer';
import { assetColumns } from './asset-columns';
import { assetListHelp } from './asset-help';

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

function AddAsset({ unitId }: { unitId: string }) {
  return (
    <Button asChild>
      <Link to={unitId ? `/master-data/assets/new?unitId=${unitId}` : '/master-data/assets/new'}>
        <ActionIcon.add aria-hidden="true" className="mr-2 h-4 w-4" />
        Add asset
      </Link>
    </Button>
  );
}

/**
 * `/master-data/assets` (page 47): the band (unit, search, status, sort; all in the URL), then one framed card holding
 * "Add asset" and the plant's assets, 20 per keyset page. Master-data administrators and the server's master-data writers
 * (manager approvers, Ask 47.2) open it.
 */
export function AssetsPage() {
  const navigate = useNavigate();
  const { filters, update } = useListFilters();
  const [unitId, setUnit] = useUnitParam();
  const canWrite = useMasterDataWriter();
  const assets = useRecordPage<MasterAssetView>(ASSETS, { ...listQueryOf(filters), ...(unitId ? { unitIds: unitId } : {}) });
  const units = useUnitNames();
  const prefetch = usePrefetchRecord(ASSETS);
  const wide = useMediaQuery('(min-width: 640px)', true);
  const unitText = useUnitScope(unitId).text;
  const columns = assetColumns({ showUnit: !unitId, showStatus: filters.status === 'all', wide, unitName: units.nameOf, prefetch });
  return (
    <MasterDataLayout title="Assets" eyebrow="Configuration" alsoAllowed={canWrite}>
      <ListBand
        label="Assets scope"
        filters={filters}
        onChange={update}
        searchLabel="Search assets"
        searchWidthClass="sm:w-60"
        leading={{ content: <UnitScopeField unitId={unitId} onChange={setUnit} />, summary: unitText }}
      />
      <Section framed titleHidden title="Assets" actions={canWrite ? <AddAsset unitId={unitId} /> : undefined} help={assetListHelp()} attributes={{ 'data-testid': 'assets-card' }}>
        <DataTable
          caption="Assets"
          columns={columns}
          rows={assets.rows}
          getRowKey={(asset) => asset.id}
          onRowClick={(asset) => navigate(`/master-data/assets/${asset.id}`)}
          rowsHaveLink
          pager={assets.pager}
          status={assets.status}
          empty={{ title: 'No assets', text: filters.q || unitId ? 'No asset matches the filters.' : 'This plant has no assets with this status yet.' }}
        />
      </Section>
    </MasterDataLayout>
  );
}
