import { Link, useNavigate } from 'react-router-dom';
import { useV2InfiniteList, flattenPages } from '@/api/v2/queries/use-v2-list';
import { DataTable, sharedValueOf, type DataTableColumn } from '@/features/ux-kit/data-table';
import { useUnitNames } from '@/features/ux-kit/labels';
import { withReturnTo } from '@/features/ux-kit/page-layout';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import type { MasterAssetView, MasterUnitView } from '../api/master-data-types';
import { sectionNameOf } from '../components/master-data-sections';
import { useMayOpenSection } from '../hooks/use-may-open-section';
import { HIERARCHY_PATH, NAME_LINK_CLASS, UNITS_PATH } from './record-label';
import { TreeError } from './tree-error';

const LIMIT = 20;
const ASSETS_PATH = '/master-data/assets';
/** The card's title while a search runs. */
export const SEARCH_RESULTS_TITLE = 'Search results';

/** The "!" of capped results: it names only the lists the reader may open (UI review 48.3). */
function moreMatchesText(lists: string[]): string {
  if (lists.length === 0) return 'More matches exist; refine the search.';
  const names = lists.join(' and ');
  return `More matches exist; refine the search, or use the ${names} ${lists.length > 1 ? 'lists' : 'list'}.`;
}

/** One result row: a unit or an asset, its page when the reader may open it, its unit for an asset. */
interface ResultRow {
  key: string;
  kind: 'Unit' | 'Asset';
  name: string;
  code: string;
  unit: string;
  to?: string;
  linkLabel: string;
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

/** Which record pages the reader may open, and the names of those lists for the "!" (UI review 48.3). */
function useOpenLists() {
  const mayOpenUnits = useMayOpenSection(UNITS_PATH);
  const mayOpenAssets = useMayOpenSection(ASSETS_PATH);
  const lists = [mayOpenUnits && sectionNameOf(UNITS_PATH), mayOpenAssets && sectionNameOf(ASSETS_PATH)].filter((name): name is string => Boolean(name));
  return { mayOpenUnits, lists };
}

/** Units first, then assets; names link back to these results with the search words (UI review 48.5). */
function useResultRows(q: string, units: MasterUnitView[], assets: MasterAssetView[], mayOpenUnits: boolean): ResultRow[] {
  const unitNames = useUnitNames();
  const back = `${HIERARCHY_PATH}?q=${encodeURIComponent(q)}`;
  const unitRows = units.map<ResultRow>((unit) => ({
    key: `unit-${unit.id}`,
    kind: 'Unit',
    name: unit.name,
    code: unit.code,
    unit: '',
    to: mayOpenUnits ? withReturnTo(`${UNITS_PATH}/${unit.id}`, back) : undefined,
    linkLabel: `Open unit ${unit.name}`,
  }));
  const assetRows = assets.map<ResultRow>((asset) => ({
    key: `asset-${asset.id}`,
    kind: 'Asset',
    name: asset.name,
    code: asset.code,
    // the unit list may still be loading: an empty cell, never "Unknown unit" for a known unit
    unit: unitNames.isLoading ? '' : unitNames.nameOf(asset.unitId),
    to: withReturnTo(`${ASSETS_PATH}/${asset.id}`, back),
    linkLabel: `Open asset ${asset.name}`,
  }));
  return [...unitRows, ...assetRows];
}

const COLUMNS: ReadonlyArray<DataTableColumn<ResultRow>> = [
  {
    id: 'name',
    header: 'Name',
    cell: (row) =>
      row.to ? (
        <Link to={row.to} aria-label={row.linkLabel} className={NAME_LINK_CLASS}>
          {row.name}
        </Link>
      ) : (
        row.name
      ),
  },
  { id: 'code', header: 'Code', cell: (row) => row.code },
  { id: 'kind', header: 'Type', cell: (row) => row.kind, nowrap: true },
  { id: 'unit', header: 'Unit', cell: (row) => row.unit },
];

/** No constant columns (UI review X6): Type only when units and assets mix, Unit only when assets are listed. */
function columnsOf(rows: readonly ResultRow[]): ReadonlyArray<DataTableColumn<ResultRow>> {
  const oneKind = sharedValueOf(rows, (row) => row.kind) !== undefined;
  const anyAsset = rows.some((row) => row.kind === 'Asset');
  return COLUMNS.filter((column) => (column.id !== 'kind' || !oneKind) && (column.id !== 'unit' || anyAsset));
}

function ResultTable({ q, units, assets }: { q: string; units: MasterUnitView[]; assets: MasterAssetView[] }) {
  const navigate = useNavigate();
  const { mayOpenUnits } = useOpenLists();
  const rows = useResultRows(q, units, assets, mayOpenUnits);
  return (
    <DataTable
      caption={SEARCH_RESULTS_TITLE}
      columns={columnsOf(rows)}
      rows={rows}
      getRowKey={(row) => row.key}
      pager="none"
      density="compact"
      onRowClick={(row) => row.to && navigate(row.to)}
      canActivateRow={(row) => Boolean(row.to)}
      rowsHaveLink
      empty={{ title: 'No matches', text: `No unit or asset matches “${q}”.` }}
    />
  );
}

/** The card head's "!" of capped results (the same two queries as the table, shared by their keys). */
export function HierarchyMoreMatches({ q }: { q: string }) {
  const { units, assets } = useSearchLists(q);
  const { lists } = useOpenLists();
  if (!units.hasNextPage && !assets.hasNextPage) return null;
  return <WarnGlyph text={moreMatchesText(lists)} testId="hierarchy-more-matches" />;
}

/**
 * Search results of the hierarchy (owner 14 Dec 2026: the shared table): active units and assets of the selected plant
 * whose code or name contains the text, the first 20 of each (the "!" of more matches is `HierarchyMoreMatches`, in the
 * card head). The page's card frames it. A row opens its record and returns to these results (UI review 48.5); unit rows
 * open only for readers who may open unit pages (48.3).
 */
export function HierarchySearchResults({ q }: { q: string }) {
  const { units, assets } = useSearchLists(q);
  if (units.isLoading || assets.isLoading) return <p className="text-[13px] text-muted-foreground">Searching…</p>;
  if (units.isError || assets.isError) {
    const retry = () => {
      void units.refetch();
      void assets.refetch();
    };
    return <TreeError text="The search could not be completed." onRetry={retry} />;
  }
  return <ResultTable q={q} units={flattenPages(units.data?.pages)} assets={flattenPages(assets.data?.pages)} />;
}
