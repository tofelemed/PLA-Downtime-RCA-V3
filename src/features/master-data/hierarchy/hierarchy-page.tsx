import { useState, type ReactNode } from 'react';
import { usePlantSelection } from '@/contexts/PlantSelectionContext';
import { PLANTS_PAGE } from '@/features/admin/plants/plants-page-path';
import { pageNameOf } from '@/features/auth/navigation-items';
import { usePlantDirectory } from '@/features/plant-selector/use-plant-directory';
import { DataState } from '@/features/ux-kit/data-state';
import { DebouncedSearchInput } from '@/features/ux-kit/debounced-search-input';
import { Page, PageHeader, Section } from '@/features/ux-kit/page-layout';
import { ReadOnlyHint } from '@/features/ux-kit/read-only-hint';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { EntityIcon } from '@/lib/icons';
import type { DirectoryOrganization as Organization, DirectoryPlant as Tenant } from '@/api/v2/types/plant-directory';
import { MasterDataGate } from '../components/master-data-gate';
import { MasterDataNav } from '../components/master-data-nav';
import { useMasterDataWriter } from '../hooks/use-master-data-writer';
import { HierarchyEditLink } from './hierarchy-edit-link';
import { HierarchyNode } from './hierarchy-node';
import { HierarchySearchResults } from './hierarchy-search';
import { PlantNode } from './plant-node';
import { TreeHead } from './tree-head';

const EYEBROW = 'Configuration';
/** the tab's own name: the refusal's title and the tree's accessible name */
const TAB_NAME = 'Plant hierarchy';

function OrganizationNode({ organization, children }: { organization: Organization; children: ReactNode }) {
  const [expanded, setExpanded] = useState(true);
  return (
    <HierarchyNode
      level={0}
      icon={EntityIcon.organization}
      kind="Organization"
      label={organization.name}
      code={organization.code}
      expandable
      expanded={expanded}
      onToggle={() => setExpanded((open) => !open)}
      actions={<HierarchyEditLink kind="organization" id={organization.id} name={organization.name} canEdit={organization.canEdit} />}
    >
      {children}
    </HierarchyNode>
  );
}

function Tree() {
  const directory = usePlantDirectory();
  const { selection, setSelection } = usePlantSelection();
  const canWrite = useMasterDataWriter();
  const actingId = selection?.tenant?.id;
  const switchTo = (organization: Organization, tenant: Tenant) => setSelection({ organization, tenant });
  if (directory.isLoading) return <DataState state="loading" />;
  if (directory.error) return <DataState state="error" error={directory.error} onRetry={directory.retry} />;
  return (
    <div>
      <TreeHead />
      <ul aria-label={TAB_NAME}>
        {directory.organizations.map((organization) => (
          <OrganizationNode key={organization.id} organization={organization}>
            {directory.tenants
              .filter((tenant) => tenant.organizationId === organization.id)
              .map((plant) => (
                <PlantNode key={plant.id} organization={organization} plant={plant} acting={plant.id === actingId} level={1} canWrite={canWrite} onSwitch={switchTo} />
              ))}
          </OrganizationNode>
        ))}
      </ul>
    </div>
  );
}

/** Top right (owner 14 Dec 2026): the entry's tabs, then the search (`?q=`), unlabelled and named by its placeholder. */
function HeaderActions({ q, onSearch }: { q: string; onSearch: (q: string) => void }) {
  return (
    <>
      <MasterDataNav inHeader />
      <DebouncedSearchInput value={q} onChange={onSearch} label="Search units and assets" placeholder="Search units and assets" className="w-full max-w-none sm:w-60" />
      <ReadOnlyHint />
    </>
  );
}

/**
 * `/setup/hierarchy` (Configuration › Plant setup › Plant hierarchy, owner 14 Dec 2026): the entry's title with its tabs
 * and the search top right, then one framed card holding organization → plants → units → assets as a tree table. Units
 * and assets load when their node opens; a search lists matching units and assets of the selected plant instead of the
 * tree. Manager approvers open it too (Ask 47.2).
 */
export function HierarchyPage() {
  const [params, setParams] = useLatestSearchParams();
  const q = params.get('q') ?? '';
  const canWrite = useMasterDataWriter();
  const setQ = (next: string) => setParams(next ? { q: next } : {}, { replace: true });
  const searching = q.trim() !== '';
  return (
    <MasterDataGate title={TAB_NAME} alsoAllowed={canWrite}>
      <Page width="wide">
        <PageHeader eyebrow={EYEBROW} title={pageNameOf(PLANTS_PAGE)} breadcrumbs={false} actions={<HeaderActions q={q} onSearch={setQ} />} />
        {searching ? (
          <HierarchySearchResults q={q.trim()} />
        ) : (
          <Section framed titleHidden title={TAB_NAME} attributes={{ 'data-testid': 'hierarchy-card' }}>
            <Tree />
          </Section>
        )}
      </Page>
    </MasterDataGate>
  );
}
