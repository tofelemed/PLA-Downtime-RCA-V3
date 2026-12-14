import { PageGate } from '@/features/admin/shared/page-gate';
import { PLANTS_PAGE } from '@/features/admin/plants/plants-page-path';
import { pageNameOf } from '@/features/auth/navigation-items';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { MasterDataNav } from '@/features/master-data/components/master-data-nav';
import { PLANT_SETTINGS_PATH, sectionNameOf } from '@/features/master-data/components/master-data-sections';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { DisplaySettingsCard } from './display-settings-card';
import { PlantFactsCard } from './plant-facts-card';
import { ReportingWeekCard } from './reporting-week-card';

const EYEBROW = 'Configuration';

/** Three short cards side by side from 1024 px, the same height (bento); stacked below. */
const GRID_CLASS = 'grid items-stretch gap-4 lg:grid-cols-3';

/**
 * Configuration › Plant setup › Plant settings (`/setup/plant-settings`, owner 14 Dec 2026): the entry's title and its
 * tabs top right, then three setting cards — date and number display, reporting week, plant — each label/value rows with
 * "Edit" at the end of its head. The readers of the old Admin panel tab open it; each card keeps its own write rule.
 */
export function SettingsPage() {
  const { canReadPlantSettings } = useCapabilities();
  const title = pageNameOf(PLANTS_PAGE);
  return (
    <PageGate title={title} allowed={canReadPlantSettings} deniedText={`Your roles in this plant do not include ${sectionNameOf(PLANT_SETTINGS_PATH)}.`} eyebrow={EYEBROW}>
      <Page width="wide">
        <PageHeader eyebrow={EYEBROW} title={title} breadcrumbs={false} actions={<MasterDataNav inHeader />} />
        <div className={GRID_CLASS}>
          <DisplaySettingsCard />
          <ReportingWeekCard />
          <PlantFactsCard />
        </div>
      </Page>
    </PageGate>
  );
}
