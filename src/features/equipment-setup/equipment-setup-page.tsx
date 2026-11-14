import { pageNameOf } from '@/features/auth/navigation-items';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { PageGate } from '@/features/admin/shared/page-gate';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { ReadinessCard } from './equipment-readiness';
import { GuideBand } from './guide-band';
import { PlantRecordsCard } from './plant-records-card';
import { ReadinessContext } from './readiness-context';
import { SetupPhaseView } from './setup-phase-view';
import { useGuideReadiness } from './use-guide-readiness';
import { useGuideUnit } from './use-guide-unit';

/** The menu section of pages 43–55 (C-1). */
const EYEBROW = 'Configuration';

/**
 * The band, the plant's record counts (master-data administrators), the chosen unit's readiness checks and the phase
 * view in reading order; the step badges read the checks from context (empty on an error or a scope change).
 */
function GuideBody() {
  const [unitId, setUnitId] = useGuideUnit();
  const guide = useGuideReadiness(unitId);
  const { canManageMasterData } = useCapabilities();
  return (
    <>
      <GuideBand guide={guide} onUnitChange={setUnitId} />
      {canManageMasterData && <PlantRecordsCard />}
      {guide.storageKey && <ReadinessCard guide={guide} />}
      <ReadinessContext.Provider value={guide.snapshot}>
        <SetupPhaseView unitId={unitId} />
      </ReadinessContext.Provider>
    </>
  );
}

/** Reference guide (page 43): every phase and step of setting up a production unit, each linking to the page where it is done. */
export function EquipmentSetupPage() {
  const capabilities = useCapabilities();
  const title = pageNameOf('/equipment-setup');
  return (
    <PageGate title={title} allowed={capabilities.canReachMasterData} deniedText="Your current role cannot access the equipment setup guide." eyebrow={EYEBROW}>
      <Page>
        <PageHeader eyebrow={EYEBROW} title={title} breadcrumbs={false} />
        <GuideBody />
      </Page>
    </PageGate>
  );
}
