import { Link, useNavigate } from 'react-router-dom';
import { useOrganizations, usePlantsPage } from '@/api/v2/queries/administration-config';
import type { OrganizationView, PlantView } from '@/api/v2/types/administration';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { Button } from '@/features/ux-kit/controls/button';
import { DataTable } from '@/features/ux-kit/data-table';
import { Section } from '@/features/ux-kit/page-layout';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { useShowsSites } from '@/features/ux-kit/use-shows-sites';
import { ActionIcon } from '@/lib/icons';
import { organizationEditPath, plantEditPath, useOrganizationColumns, usePlantColumns } from './hierarchy-columns';
import { PLANTS_PAGE } from './plants-page-path';

/** A card's own create action (owner 14 Dec 2026): small, primary, at the right end of the card head. */
function NewLink({ to, label }: { to: string; label: string }) {
  return (
    <Button asChild size="sm">
      <Link to={to}>
        <ActionIcon.add aria-hidden="true" />
        {label}
      </Link>
    </Button>
  );
}

function OrganizationsCard({ wide }: { wide: boolean }) {
  const navigate = useNavigate();
  const { canManagePlants, isSuperAdmin } = useCapabilities();
  const organizations = useOrganizations();
  const add = isSuperAdmin && <NewLink to={`${PLANTS_PAGE}/organizations/new`} label="New organization" />;
  return (
    <Section framed title="Organizations" actions={add} attributes={{ 'data-testid': 'organizations-card' }}>
      <DataTable
        caption="Organizations"
        columns={useOrganizationColumns(wide)}
        rows={organizations.data?.items ?? []}
        getRowKey={(org) => org.id}
        onRowClick={(org: OrganizationView) => navigate(organizationEditPath(org.id))}
        canActivateRow={(org) => canManagePlants && org.canEdit}
        rowLabel={(org) => `Edit organization ${org.name}`}
        status={{ isLoading: organizations.isLoading, isError: organizations.isError, error: organizations.error, onRetry: () => void organizations.refetch() }}
        empty={{ title: 'No organizations', text: 'No organization you can see yet.' }}
      />
    </Section>
  );
}

function PlantsCard({ wide, organizationCount }: { wide: boolean; organizationCount: number }) {
  const navigate = useNavigate();
  const { canManagePlants } = useCapabilities();
  const plants = usePlantsPage();
  const columns = usePlantColumns({ wide, showsSites: useShowsSites(), withOrganization: organizationCount > 1 });
  return (
    <Section framed title="Plants" actions={canManagePlants && <NewLink to={`${PLANTS_PAGE}/new`} label="New plant" />} attributes={{ 'data-testid': 'plants-card' }}>
      <DataTable
        caption="Plants"
        columns={columns}
        rows={plants.rows}
        getRowKey={(plant) => plant.id}
        onRowClick={(plant: PlantView) => navigate(plantEditPath(plant.id))}
        canActivateRow={(plant) => canManagePlants && plant.canEdit}
        rowLabel={(plant) => `Edit plant ${plant.name}`}
        pager={plants.pager}
        status={plants.status}
        empty={{ title: 'No plants', text: 'No plant you administer yet.' }}
      />
    </Section>
  );
}

/**
 * Organizations and plants (owner 14 Dec 2026): two framed cards on the shared table, full width one under the other; a
 * row the user may edit opens its edit page; each card's "New …" sits at the right end of its head.
 */
export function PlantsSection() {
  const wide = useMediaQuery('(min-width: 640px)', true);
  const organizationCount = useOrganizations().data?.items.length ?? 0;
  return (
    <>
      <OrganizationsCard wide={wide} />
      <PlantsCard wide={wide} organizationCount={organizationCount} />
    </>
  );
}
