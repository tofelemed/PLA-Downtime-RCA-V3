import { useCapabilities } from '@/features/auth/use-capabilities';
import { MasterDataNav } from '@/features/master-data/components/master-data-nav';
import { sectionNameOf } from '@/features/master-data/components/master-data-sections';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { useShowsSites } from '@/features/ux-kit/use-shows-sites';
import { PageGate } from '../shared/page-gate';
import { PlantsSection } from './plants-section';
import { PLANTS_PAGE } from './plants-page-path';
import { SitesSection } from './sites-section';

/** The menu section of pages 43–55 (C-1). */
const EYEBROW = 'Configuration';

/**
 * `/setup/plants` (Configuration › Plant setup, first tab): organizations, plants and, for a plant with several sites, its sites (moved from the Admin panel,
 * owner decision 22 Oct 2026). The plant's administrators read it and manage its sites; SuperAdmin and
 * OrgAdmin also create and edit plants. Header: eyebrow and title (page 44 ruling 1).
 */
export function PlantsPage() {
  const { canAdministerTenant } = useCapabilities();
  const showsSites = useShowsSites();
  const title = sectionNameOf(PLANTS_PAGE);
  return (
    <PageGate title={title} allowed={canAdministerTenant} deniedText="Only the plant’s administrators can open organizations and plants." eyebrow={EYEBROW}>
      <Page width="wide">
        <PageHeader eyebrow={EYEBROW} title={title} breadcrumbs={false} />
        <MasterDataNav />
        <PlantsSection />
        {showsSites && <SitesSection />}
      </Page>
    </PageGate>
  );
}
