import { Link } from 'react-router-dom';
import { useV2InfiniteList, flattenPages } from '@/api/v2/queries/use-v2-list';
import { useUnitNames } from '@/features/ux-kit/labels';
import { withReturnTo } from '@/features/ux-kit/page-layout';
import { EntityIcon } from '@/lib/icons';
import type { MasterAssetView, MasterUnitView } from '../api/master-data-types';
import { sectionNameOf } from '../components/master-data-sections';
import { useMayOpenSection } from '../hooks/use-may-open-section';
import { codeAndName, HIERARCHY_PATH, NAME_LINK_CLASS, UNITS_PATH } from './record-label';
import { TreeError } from './tree-error';

const LIMIT = 20;
const ASSETS_PATH = '/master-data/assets';

/** The hint under capped results: it names only the lists the reader may open (UI review 48.3). */
function moreMatchesText(lists: string[]): string {
  if (lists.length === 0) return 'More matches exist; refine the search.';
  const names = lists.join(' and ');
  return `More matches exist; refine the search, or use the ${names} ${lists.length > 1 ? 'lists' : 'list'}.`;
}

function UnitResult({ unit, back, mayOpen }: { unit: MasterUnitView; back: string; mayOpen: boolean }) {
  const label = codeAndName(unit.code, unit.name);
  return (
    <li className="flex items-center gap-2 text-sm">
      <EntityIcon.unit className="h-4 w-4 text-muted-foreground" aria-hidden />
      <span className="sr-only">Unit: </span>
      {mayOpen ? (
        <Link className={NAME_LINK_CLASS} to={withReturnTo(`${UNITS_PATH}/${unit.id}`, back)} aria-label={`Open unit ${label}`}>
          {label}
        </Link>
      ) : (
        <span>{label}</span>
      )}
    </li>
  );
}

function AssetResult({ asset, back, unitName }: { asset: MasterAssetView; back: string; unitName: string }) {
  return (
    <li className="flex items-center gap-2 text-sm">
      <EntityIcon.asset className="h-4 w-4 text-muted-foreground" aria-hidden />
      <span className="sr-only">Asset: </span>
      <Link className={NAME_LINK_CLASS} to={withReturnTo(`${ASSETS_PATH}/${asset.id}`, back)} aria-label={`Open asset ${asset.name}`}>
        {codeAndName(asset.code, asset.name)}
      </Link>
      <span className="text-muted-foreground">in {unitName}</span>
    </li>
  );
}

function useSearchLists(q: string) {
  const units = useV2InfiniteList<MasterUnitView>({
    resource: 'units',
    path: '/units',
    query: { q, status: 'active', sort: 'code', limit: LIMIT },
    key: { filters: { kind: '/units', search: q } },
  });
  const assets = useV2InfiniteList<MasterAssetView>({
    resource: 'assets',
    path: '/assets',
    query: { q, status: 'active', sort: 'code', limit: LIMIT },
    key: { filters: { kind: '/assets', search: q } },
  });
  return { units, assets };
}

/** Which record pages the reader may open, and the names of those lists for the hint (UI review 48.3). */
function useOpenLists() {
  const mayOpenUnits = useMayOpenSection(UNITS_PATH);
  const mayOpenAssets = useMayOpenSection(ASSETS_PATH);
  const lists = [mayOpenUnits && sectionNameOf(UNITS_PATH), mayOpenAssets && sectionNameOf(ASSETS_PATH)].filter((name): name is string => Boolean(name));
  return { mayOpenUnits, lists };
}

interface ResultListProps {
  q: string;
  units: MasterUnitView[];
  assets: MasterAssetView[];
  more: boolean;
}

function ResultList({ q, units, assets, more }: ResultListProps) {
  const unitNames = useUnitNames();
  const { mayOpenUnits, lists } = useOpenLists();
  const back = `${HIERARCHY_PATH}?q=${encodeURIComponent(q)}`;
  return (
    <ul className="space-y-1" aria-label="Search results">
      {units.map((unit) => <UnitResult key={unit.id} unit={unit} back={back} mayOpen={mayOpenUnits} />)}
      {assets.map((asset) => <AssetResult key={asset.id} asset={asset} back={back} unitName={unitNames.nameOf(asset.unitId)} />)}
      {more && <li className="text-xs text-muted-foreground">{moreMatchesText(lists)}</li>}
    </ul>
  );
}

/**
 * Search results of the hierarchy: active units and assets of the selected plant whose code or name contains the text
 * (first 20 of each, with a hint when there are more). Names link as in the tree and return to these results
 * (UI review 48.5); unit names link only for readers who may open unit pages (48.3).
 */
export function HierarchySearchResults({ q }: { q: string }) {
  const { units, assets } = useSearchLists(q);
  const unitRows = flattenPages(units.data?.pages);
  const assetRows = flattenPages(assets.data?.pages);
  if (units.isLoading || assets.isLoading) return <p className="text-sm text-muted-foreground">Searching…</p>;
  if (units.isError || assets.isError) {
    const retry = () => {
      void units.refetch();
      void assets.refetch();
    };
    return <TreeError text="The search could not be completed." onRetry={retry} />;
  }
  if (unitRows.length + assetRows.length === 0) return <p className="text-sm text-muted-foreground">No unit or asset matches “{q}”.</p>;
  return <ResultList q={q} units={unitRows} assets={assetRows} more={Boolean(units.hasNextPage || assets.hasNextPage)} />;
}
