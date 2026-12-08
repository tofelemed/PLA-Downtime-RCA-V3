import type { SiteV2View } from '@/api/v2/types/sites';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import type { MasterUnitView } from '../api/master-data-types';
import { RecordLink } from '../components/record-link';
import { RecordStatusBadge } from '../components/record-status-badge';

export interface UnitColumnOptions {
  /** the Status column (and the phone badge): only with "Active and retired units" */
  showStatus: boolean;
  /** the plant's sites when it has more than one (page 45 Ask 45.1); null hides the Site column */
  sites: readonly SiteV2View[] | null;
  /** the unit page's address, carrying the list's address as its way back */
  hrefOf: (unit: MasterUnitView) => string;
  prefetch: (id: string) => void;
  /** the unit's live state (7.8): "Live since …", "Live before the go-live gate (checks not run)" or "Not live" */
  liveText: (unit: MasterUnitView) => string;
}

/** "HDPE plant (default)" for the default site (as the unit form names it), the site's name otherwise. */
export function siteTextOf(unit: MasterUnitView, sites: readonly SiteV2View[]): string {
  const fallback = sites.find((site) => site.isDefault);
  const site = sites.find((candidate) => candidate.id === unit.siteId) ?? fallback;
  if (!site) return unit.siteName ?? 'Not set';
  return site.isDefault ? `${site.name} (default)` : site.name;
}

const nameLink = (unit: MasterUnitView, options: UnitColumnOptions) => (
  <RecordLink to={options.hrefOf(unit)} onPrefetch={() => options.prefetch(unit.id)}>
    {unit.name}
  </RecordLink>
);
const code = (unit: MasterUnitView) => <span className="font-mono">{unit.code}</span>;
/** F01 (5.7b): whether plant totals add the unit's losses (absent from older servers = counted). */
const plantTotalText = (unit: MasterUnitView) => (unit.countsInPlantTotal === false ? 'Not added' : 'Counted');

/**
 * One line, cut with an ellipsis only when it overflows the column, the whole text on hover (design system §13 rule 15);
 * "No description" when empty. `w-0 min-w-full` keeps the text out of the table's width, so the column takes the room the
 * other columns leave and no more (UI review 45.2).
 */
function descriptionCell(unit: MasterUnitView) {
  if (!unit.description) return <span className="text-muted-foreground">No description</span>;
  return (
    <span className="block w-0 min-w-full truncate" title={unit.description}>
      {unit.description}
    </span>
  );
}

/** Wide: Code · Name · Description · Live (7.8) · Plant total · Status (with all) · Site (several sites), ruling 6. */
function wideColumns(options: UnitColumnOptions): DataTableColumn<MasterUnitView>[] {
  const columns: DataTableColumn<MasterUnitView>[] = [
    { id: 'code', header: 'Code', cell: code, nowrap: true },
    // whole names: the description column takes the remaining width, so the other columns keep their text on one line
    { id: 'name', header: 'Name', cell: (unit) => nameLink(unit, options), nowrap: true },
    { id: 'description', header: 'Description', cell: descriptionCell, width: '100%' },
    { id: 'live', header: 'Live', cell: (unit) => options.liveText(unit), nowrap: true },
    { id: 'plantTotal', header: 'Plant total', cell: plantTotalText, nowrap: true },
  ];
  if (options.showStatus) columns.push({ id: 'status', header: 'Status', nowrap: true, cell: (unit) => <RecordStatusBadge retired={unit.retiredAt !== null} /> });
  const sites = options.sites;
  if (sites) columns.push({ id: 'site', header: 'Site', cell: (unit) => siteTextOf(unit, sites), nowrap: true });
  return columns;
}

/** Below 640 px one stacked row per unit: name (+ status), code, the description, the site (ruling 7), the live state. */
function stackedColumns(options: UnitColumnOptions): DataTableColumn<MasterUnitView>[] {
  const lines = (unit: MasterUnitView) => [
    { parts: [nameLink(unit, options)], tone: 'strong' as const, badge: options.showStatus ? <RecordStatusBadge retired={unit.retiredAt !== null} /> : undefined },
    { parts: [code(unit)], tone: 'muted' as const, keepWhole: true },
    { parts: unit.description ? [<span key="description" className="line-clamp-2" title={unit.description}>{unit.description}</span>] : [] },
    { parts: options.sites ? [`Site: ${siteTextOf(unit, options.sites)}`] : [], tone: 'muted' as const },
    { parts: [options.liveText(unit)], tone: 'muted' as const },
    { parts: unit.countsInPlantTotal === false ? ['Not added to the plant total'] : [], tone: 'muted' as const },
  ];
  return [{ id: 'unit', header: 'Unit', cell: (unit) => <StackedCell lines={lines(unit)} /> }];
}

/** The units list's columns (page 45 rulings 6, 7): today's columns wide, one stacked column below 640 px. */
export function unitColumns(wide: boolean, options: UnitColumnOptions): DataTableColumn<MasterUnitView>[] {
  return wide ? wideColumns(options) : stackedColumns(options);
}
