import type { SiteView } from '@/api/v2/types/sites';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import type { MasterUnitView } from '../api/master-data-types';
import { RecordStatusBadge } from '../components/record-status-badge';

export interface UnitColumnOptions {
  /** the Status column (and the phone badge): only with "Active and retired units" */
  showStatus: boolean;
  /** the plant's sites when it has more than one (page 45 Ask 45.1); null hides the Site column */
  sites: readonly SiteView[] | null;
  /** the unit's live state (7.8): "Live since …", "Live before the go-live gate (checks not run)" or "Not live" */
  liveText: (unit: MasterUnitView) => string;
}

/** "HDPE plant (default)" for the default site (as the unit form names it), the site's name otherwise. */
export function siteTextOf(unit: MasterUnitView, sites: readonly SiteView[]): string {
  const fallback = sites.find((site) => site.isDefault);
  const site = sites.find((candidate) => candidate.id === unit.siteId) ?? fallback;
  if (!site) return unit.siteName ?? 'Not set';
  return site.isDefault ? `${site.name} (default)` : site.name;
}

const code = (unit: MasterUnitView) => <span className="font-mono">{unit.code}</span>;
/** F01 (5.7b): whether plant totals add the unit's losses (absent from older servers = counted). */
const plantTotalText = (unit: MasterUnitView) => (unit.countsInPlantTotal === false ? 'Not added' : 'Counted');
/** The name, its description on hover (the description column went, owner 14 Dec 2026: only the important columns). */
const name = (unit: MasterUnitView) => <span title={unit.description ?? undefined}>{unit.name}</span>;

/** Wide: Code · Name · Live (7.8) · Plant total · Status (with all) · Site (several sites); the whole row opens the unit. */
function wideColumns(options: UnitColumnOptions): DataTableColumn<MasterUnitView>[] {
  const columns: DataTableColumn<MasterUnitView>[] = [
    { id: 'code', header: 'Code', cell: code, nowrap: true },
    { id: 'name', header: 'Name', cell: name },
    { id: 'live', header: 'Live', cell: (unit) => options.liveText(unit), nowrap: true },
    { id: 'plantTotal', header: 'Plant total', cell: plantTotalText, nowrap: true },
  ];
  if (options.showStatus) columns.push({ id: 'status', header: 'Status', nowrap: true, cell: (unit) => <RecordStatusBadge retired={unit.retiredAt !== null} /> });
  const sites = options.sites;
  if (sites) columns.push({ id: 'site', header: 'Site', cell: (unit) => siteTextOf(unit, sites), nowrap: true });
  return columns;
}

/** Below 640 px one stacked row per unit: name (+ status), code, the site, the live state. */
function stackedColumns(options: UnitColumnOptions): DataTableColumn<MasterUnitView>[] {
  const lines = (unit: MasterUnitView) => [
    { parts: [name(unit)], badge: options.showStatus ? <RecordStatusBadge retired={unit.retiredAt !== null} /> : undefined },
    { parts: [code(unit)], tone: 'muted' as const, keepWhole: true },
    { parts: options.sites ? [`Site: ${siteTextOf(unit, options.sites)}`] : [], tone: 'muted' as const },
    { parts: [options.liveText(unit)], tone: 'muted' as const },
    { parts: unit.countsInPlantTotal === false ? ['Not added to the plant total'] : [], tone: 'muted' as const },
  ];
  return [{ id: 'unit', header: 'Unit', cell: (unit) => <StackedCell lines={lines(unit)} /> }];
}

/** The units list's columns: the wide table from 640 px, one stacked column below. */
export function unitColumns(wide: boolean, options: UnitColumnOptions): DataTableColumn<MasterUnitView>[] {
  return wide ? wideColumns(options) : stackedColumns(options);
}
