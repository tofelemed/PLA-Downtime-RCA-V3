import { useState, type ReactNode } from 'react';
import { usePlantSelection } from '@/contexts/PlantSelectionContext';
import { usePlantDirectory } from '@/features/plant-selector/use-plant-directory';
import { DataState } from '@/features/ux-kit/data-state';
import { Section } from '@/features/ux-kit/page-layout';
import { EntityIcon } from '@/lib/icons';
import type { DirectoryOrganization as Organization, DirectoryPlant as Tenant } from '@/api/v2/types/plant-directory';
import { MasterDataLayout } from '../components/master-data-layout';
import { useMasterDataWriter } from '../hooks/use-master-data-writer';
import { HierarchyBand } from './hierarchy-band';
import { HierarchyEditLink } from './hierarchy-edit-link';
import { hierarchyHelp } from './hierarchy-help';
import { HierarchyNode } from './hierarchy-node';
import { HierarchySearchResults } from './hierarchy-search';
import { PlantNode } from './plant-node';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';

function OrganizationNode({ organization, children }: { organization: Organization; children: ReactNode }) {
  const [expanded, setExpanded] = useState(true);
  return (
    <HierarchyNode
      level={0}
      icon={EntityIcon.organization}
      kind="Organization"
      label={organization.name}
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
    <ul aria-label="Plant hierarchy" className="space-y-0.5">
      {directory.organizations.map((organization) => (
        <OrganizationNode key={organization.id} organization={organization}>
          {directory.tenants
            .filter((tenant) => tenant.organizationId === organization.id)
            .map((plant) => (
              <PlantNode
                key={plant.id}
                organization={organization}
                plant={plant}
                acting={plant.id === actingId}
                level={1}
                canWrite={canWrite}
                onSwitch={switchTo}
              />
            ))}
        </OrganizationNode>
      ))}
    </ul>
  );
}

/**
 * `/master-data/hierarchy` (page 48): the eyebrow header, the band (search, "Organizations & plants ↗"), then one framed
 * card holding organization → plants → units → assets. Units and assets load when their node opens; a search lists
 * matching units and assets of the selected plant instead of the tree. Manager approvers open it too (Ask 47.2).
 */
export function HierarchyPage() {
  const [params, setParams] = useLatestSearchParams();
  const q = params.get('q') ?? '';
  const canWrite = useMasterDataWriter();
  const setQ = (next: string) => setParams(next ? { q: next } : {}, { replace: true });
  return (
    <MasterDataLayout title="Plant hierarchy" eyebrow="Configuration" alsoAllowed={canWrite}>
      <HierarchyBand q={q} onSearch={setQ} />
      <Section framed titleHidden title="Plant hierarchy" help={hierarchyHelp()} attributes={{ 'data-testid': 'hierarchy-card' }}>
        {q.trim() ? <HierarchySearchResults q={q.trim()} /> : <Tree />}
      </Section>
    </MasterDataLayout>
  );
}
