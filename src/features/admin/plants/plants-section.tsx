import { Link } from 'react-router-dom';
import { useOrganizations, usePlantsPage } from '@/api/v2/queries/administration-config';
import { Button } from '@/features/ux-kit/controls/button';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataTable } from '@/features/ux-kit/data-table';
import { Section } from '@/features/ux-kit/page-layout';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { ActionIcon } from '@/lib/icons';
import { useOrganizationColumns, usePlantColumns } from './hierarchy-columns';
import { useShowsSites } from '@/features/ux-kit/use-shows-sites';
import { organizationsHelp, plantsHelp } from './plants-help';
import { PLANTS_PAGE } from './plants-page-path';

/** A card head's add action: outline with the add icon; none of the three is the page's single main action (ruling 3). */
function AddLink({ to, label }: { to: string; label: string }) {
  return (
    <Button asChild variant="outline" size="sm">
      <Link to={to}>
        <ActionIcon.add aria-hidden="true" />
        {label}
      </Link>
    </Button>
  );
}

/** Organizations and plants (page 44 rulings 3–7): two framed report cards, each with its add action and one help. */
export function PlantsSection() {
  const { isSuperAdmin, canManagePlants } = useCapabilities();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const organizations = useOrganizations();
  const plants = usePlantsPage();
  const orgColumns = useOrganizationColumns(wide);
  const showsSites = useShowsSites();
  const plantColumns = usePlantColumns(wide, showsSites);
  return (
    <>
      <Section
        framed
        title="Organizations"
        help={organizationsHelp()}
        actions={isSuperAdmin && <AddLink to={`${PLANTS_PAGE}/organizations/new`} label="Add organization" />}
        attributes={{ 'data-testid': 'organizations-card' }}
      >
        <DataTable
          caption="Organizations"
          columns={orgColumns}
          rows={organizations.data?.items ?? []}
          getRowKey={(org) => org.id}
          status={{ isLoading: organizations.isLoading, isError: organizations.isError, error: organizations.error, onRetry: () => void organizations.refetch() }}
          empty={{ title: 'No organizations', text: 'No organization you can see yet.' }}
        />
      </Section>
      <Section framed title="Plants" help={plantsHelp({ showsSites })} actions={canManagePlants && <AddLink to={`${PLANTS_PAGE}/new`} label="Add plant" />} attributes={{ 'data-testid': 'plants-card' }}>
        <DataTable
          caption="Plants"
          columns={plantColumns}
          rows={plants.rows}
          getRowKey={(plant) => plant.id}
          pager={plants.pager}
          status={plants.status}
          empty={{ title: 'No plants', text: 'No plant you administer yet.' }}
        />
      </Section>
    </>
  );
}
