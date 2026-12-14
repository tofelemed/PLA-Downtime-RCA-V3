import { Link } from 'react-router-dom';
import { pageNameOf } from '@/features/auth/navigation-items';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { MasterDataNav } from '@/features/master-data/components/master-data-nav';
import { Button } from '@/features/ux-kit/controls/button';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { useShowsSites } from '@/features/ux-kit/use-shows-sites';
import { ActionIcon } from '@/lib/icons';
import { PageGate } from '../shared/page-gate';
import { PlantsSection } from './plants-section';
import { PLANTS_PAGE } from './plants-page-path';
import { SitesSection } from './sites-section';

/** The menu section of pages 43–55 (C-1). */
const EYEBROW = 'Configuration';

/**
 * Top right (owner 14 Dec 2026): the entry's tabs, then "New organization" (grey, super administrators) and "New plant"
 * (primary, who manages plants).
 */
function HeaderActions() {
  const { isSuperAdmin, canManagePlants } = useCapabilities();
  return (
    <>
      <MasterDataNav inHeader />
      {isSuperAdmin && (
        <Button asChild variant="secondary">
          <Link to={`${PLANTS_PAGE}/organizations/new`}>
            <ActionIcon.add aria-hidden="true" />
            New organization
          </Link>
        </Button>
      )}
      {canManagePlants && (
        <Button asChild>
          <Link to={`${PLANTS_PAGE}/new`}>
            <ActionIcon.add aria-hidden="true" />
            New plant
          </Link>
        </Button>
      )}
    </>
  );
}

/**
 * `/setup/plants` (Configuration › Plant setup, first tab): organizations, plants and, for a plant with several sites, its
 * sites. The plant's administrators read it and manage its sites; SuperAdmin and OrgAdmin also create and edit plants.
 */
export function PlantsPage() {
  const { canAdministerTenant } = useCapabilities();
  const showsSites = useShowsSites();
  const title = pageNameOf(PLANTS_PAGE);
  return (
    <PageGate title={title} allowed={canAdministerTenant} deniedText="Only the plant’s administrators can open organizations and plants." eyebrow={EYEBROW}>
      <Page width="wide">
        <PageHeader eyebrow={EYEBROW} title={title} breadcrumbs={false} actions={<HeaderActions />} />
        <PlantsSection />
        {showsSites && <SitesSection />}
      </Page>
    </PageGate>
  );
}
