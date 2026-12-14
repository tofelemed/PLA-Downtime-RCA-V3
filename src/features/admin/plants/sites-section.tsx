import { useState } from 'react';
import { useSiteList } from '@/api/v2/queries/sites';
import type { SiteV2View } from '@/api/v2/types/sites';
import { Button } from '@/features/ux-kit/controls/button';
import { usePlantSelection } from '@/contexts/PlantSelectionContext';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataTable, StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { NumberText } from '@/features/ux-kit/number-text';
import { Section } from '@/features/ux-kit/page-layout';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { ActionIcon } from '@/lib/icons';
import { SiteDialog } from './site-dialog';

/** Which dialog is open: none, add, or rename one site. */
type Editing = null | 'new' | SiteV2View;

const DEFAULT_BADGE = <StatusBadge tone="neutral" className="whitespace-nowrap">Default</StatusBadge>;
/** Today's production day start of the plant calendar; "Not set" before the plant has a published calendar. */
const dayStartOf = (site: SiteV2View) => site.operationalDayStart?.slice(0, 5) ?? 'Not set';
const unitsOf = (site: SiteV2View) => <NumberText value={site.unitCount} />;

/** Below 640 px one stacked column: the name and "Default", then "Day starts 06:00 · 2 units" (ruling 7). */
function stackedColumns(): DataTableColumn<SiteV2View>[] {
  const lines = (site: SiteV2View) => [
    { parts: [<span key="name">{site.name}</span>], badge: site.isDefault ? DEFAULT_BADGE : undefined },
    { parts: [`Day starts ${dayStartOf(site)}`, <span key="units">{unitsOf(site)} {site.unitCount === 1 ? 'unit' : 'units'}</span>], tone: 'muted' as const, keepWhole: true },
  ];
  return [{ id: 'site', header: 'Site', cell: (site) => <StackedCell lines={lines(site)} /> }];
}

/**
 * One value per column (owner 14 Dec 2026): Site · Default · Day starts · Units. The time zone is always the plant's
 * (the Plants table names it), so it is not repeated here.
 */
function wideColumns(): DataTableColumn<SiteV2View>[] {
  return [
    { id: 'name', header: 'Site', cell: (site) => site.name },
    { id: 'default', header: 'Default', cell: (site) => (site.isDefault ? DEFAULT_BADGE : ''), nowrap: true },
    { id: 'day', header: 'Day starts', cell: dayStartOf, nowrap: true },
    { id: 'units', header: 'Units', cell: unitsOf, align: 'right' },
  ];
}

/**
 * Sites of the plant selected in the header: a framed card with "Add site" (small, the card's one primary) at the right end of its head; for the plant's
 * administrators a row opens its rename dialog. The server refuses anyone else.
 */
export function SitesSection() {
  const { canAdministerTenant } = useCapabilities();
  const { selection } = usePlantSelection();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const sites = useSiteList();
  const [editing, setEditing] = useState<Editing>(null);
  const plantName = selection?.tenant?.name ?? 'the selected plant';
  const title = `Sites of ${plantName}`;
  const add = canAdministerTenant && (
    <Button size="sm" onClick={() => setEditing('new')}>
      <ActionIcon.add aria-hidden="true" />
      Add site
    </Button>
  );
  return (
    <Section framed title={title} actions={add} attributes={{ 'data-testid': 'sites-card' }}>
      <DataTable
        caption={title}
        columns={wide ? wideColumns() : stackedColumns()}
        rows={sites.items}
        getRowKey={(site) => site.id}
        onRowClick={canAdministerTenant ? (site: SiteV2View) => setEditing(site) : undefined}
        rowLabel={(site) => `Rename site ${site.name}`}
        pager="none"
        status={{ isLoading: sites.isLoading, isError: sites.isError, error: sites.error, onRetry: () => void sites.refetch() }}
        empty={{ title: 'No sites', text: 'This plant has no sites yet.' }}
      />
      {editing && <SiteDialog site={editing === 'new' ? null : editing} plantName={plantName} onClose={() => setEditing(null)} />}
    </Section>
  );
}
