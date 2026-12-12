import { useState } from 'react';
import { useSiteList } from '@/api/v2/queries/sites';
import type { SiteV2View } from '@/api/v2/types/sites';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/features/ux-kit/controls/button';
import { usePlantSelection } from '@/contexts/PlantSelectionContext';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataTable, StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { NumberText } from '@/features/ux-kit/number-text';
import { Section } from '@/features/ux-kit/page-layout';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { ActionIcon } from '@/lib/icons';
import { sitesHelp } from './plants-help';
import { SiteDialog } from './site-dialog';

/** Which dialog is open: none, add, or rename one site. */
type Editing = null | 'new' | SiteV2View;
type Rename = ((site: SiteV2View) => void) | null;

const DEFAULT_BADGE = <Badge variant="secondary" className="whitespace-nowrap">Default</Badge>;
/** Today's production day start of the plant calendar; "Not set" before the plant has a published calendar. */
const dayStartOf = (site: SiteV2View) => site.operationalDayStart?.slice(0, 5) ?? 'Not set';

function RenameButton({ site, onRename }: { site: SiteV2View; onRename: (site: SiteV2View) => void }) {
  return (
    <Button variant="ghost" size="sm" className="whitespace-nowrap" onClick={() => onRename(site)} aria-label={`Rename site ${site.name}`}>
      <ActionIcon.edit aria-hidden="true" />
      Rename
    </Button>
  );
}

/** Below 640 px one stacked column: the name and "Default", then "Asia/Tehran · Day starts 06:00 · 2 units", then Rename (ruling 7). */
function stackedColumns(onRename: Rename): DataTableColumn<SiteV2View>[] {
  const lines = (site: SiteV2View) => [
    { parts: [<span key="name" className="font-medium">{site.name}</span>], badge: site.isDefault ? DEFAULT_BADGE : undefined },
    { parts: [site.timezone, `Day starts ${dayStartOf(site)}`, <span key="units"><NumberText value={site.unitCount} /> {site.unitCount === 1 ? 'unit' : 'units'}</span>], tone: 'muted' as const, keepWhole: true },
  ];
  return [{ id: 'site', header: 'Site', cell: (site) => <StackedCell lines={lines(site)} action={onRename && <RenameButton site={site} onRename={onRename} />} /> }];
}

function wideColumns(onRename: Rename): DataTableColumn<SiteV2View>[] {
  const columns: DataTableColumn<SiteV2View>[] = [
    { id: 'name', header: 'Site', cell: (site) => <>{site.name}{site.isDefault && <span className="ml-2">{DEFAULT_BADGE}</span>}</> },
    { id: 'zone', header: 'Time zone', cell: (site) => site.timezone, nowrap: true },
    { id: 'day', header: 'Day starts', cell: dayStartOf, nowrap: true },
    { id: 'units', header: 'Units', cell: (site) => <NumberText value={site.unitCount} />, align: 'right' },
  ];
  if (!onRename) return columns;
  const actions = { id: 'actions', header: <span className="sr-only">Actions</span>, headerLabel: 'Actions', cell: (site: SiteV2View) => <div className="flex justify-end"><RenameButton site={site} onRename={onRename} /></div> };
  return [...columns, actions];
}

/**
 * Sites of the plant selected in the header (page 44 rulings 3, 4, 7): a framed report card with "Add site" and one
 * help. Plant administrators add and rename sites; the server refuses anyone else.
 */
export function SitesSection() {
  const { canAdministerTenant } = useCapabilities();
  const { selection } = usePlantSelection();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const sites = useSiteList();
  const [editing, setEditing] = useState<Editing>(null);
  const plantName = selection?.tenant?.name ?? 'the selected plant';
  const onRename: Rename = canAdministerTenant ? setEditing : null;
  const title = `Sites of ${plantName}`;
  const add = canAdministerTenant && (
    <Button variant="outline" size="sm" onClick={() => setEditing('new')}>
      <ActionIcon.add aria-hidden="true" />
      Add site
    </Button>
  );
  return (
    <Section framed title={title} help={sitesHelp()} actions={add} attributes={{ 'data-testid': 'sites-card' }}>
      <DataTable
        caption={title}
        columns={wide ? wideColumns(onRename) : stackedColumns(onRename)}
        rows={sites.items}
        getRowKey={(site) => site.id}
        pager="none"
        status={{ isLoading: sites.isLoading, isError: sites.isError, error: sites.error, onRetry: () => void sites.refetch() }}
        empty={{ title: 'No sites', text: 'This plant has no sites yet.' }}
      />
      {editing && <SiteDialog site={editing === 'new' ? null : editing} plantName={plantName} onClose={() => setEditing(null)} />}
    </Section>
  );
}
