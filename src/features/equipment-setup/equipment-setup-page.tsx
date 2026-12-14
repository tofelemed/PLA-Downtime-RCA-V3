import { pageNameOf } from '@/features/auth/navigation-items';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { PageGate } from '@/features/admin/shared/page-gate';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { ReadinessCard } from './equipment-readiness';
import { GuideUnitSelect } from './guide-unit-select';
import { PlantRecordsCard } from './plant-records-card';
import { ReadinessContext } from './readiness-context';
import { SetupPhaseView } from './setup-phase-view';
import { useGuideReadiness } from './use-guide-readiness';
import { useGuideUnit } from './use-guide-unit';

/** The menu section of pages 43–55 (C-1). */
const EYEBROW = 'Configuration';

/**
 * The header (eyebrow, title, the unit top right), the plant's record counts (master-data administrators), the phases
 * with the shown phase's steps, then the chosen unit's readiness checks; the step and phase badges read the checks from
 * context (empty on an error or a scope change).
 */
function GuideScreen({ title }: { title: string }) {
  const [unitId, setUnitId] = useGuideUnit();
  const guide = useGuideReadiness(unitId);
  const { canManageMasterData } = useCapabilities();
  return (
    <Page>
      <PageHeader eyebrow={EYEBROW} title={title} breadcrumbs={false} actions={<GuideUnitSelect unitId={unitId} onChange={setUnitId} />} />
      {canManageMasterData && <PlantRecordsCard />}
      <ReadinessContext.Provider value={guide.snapshot}>
        <SetupPhaseView unitId={unitId} />
      </ReadinessContext.Provider>
      {guide.storageKey && <ReadinessCard guide={guide} />}
    </Page>
  );
}

/** Setup guide (page 43): every phase and step of setting up a production unit, each opening the page where it is done. */
export function EquipmentSetupPage() {
  const capabilities = useCapabilities();
  const title = pageNameOf('/equipment-setup');
  return (
    <PageGate title={title} allowed={capabilities.canReachMasterData} deniedText="Your current role cannot access the equipment setup guide." eyebrow={EYEBROW}>
      <GuideScreen title={title} />
    </PageGate>
  );
}
