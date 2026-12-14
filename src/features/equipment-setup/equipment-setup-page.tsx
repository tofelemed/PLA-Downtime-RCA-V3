import { Navigate, useLocation } from 'react-router-dom';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { PageGate } from '@/features/admin/shared/page-gate';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { GUIDE_DENIED, GUIDE_EYEBROW, guideTitle, phaseOfKey, phasePath } from './guide-paths';
import { GuideUnitSelect } from './guide-unit-select';
import { PlantRecordsCard } from './plant-records-card';
import { ReadinessContext } from './readiness-context';
import { CheckReadinessButton } from './readiness-dialog';
import { SetupPhaseCards } from './setup-phase-cards';
import { useGuideReadiness } from './use-guide-readiness';
import { useGuideUnit } from './use-guide-unit';

/**
 * The landing (owner 14 Dec 2026): the header (eyebrow, title; the unit and, with a unit, "Check readiness" top right),
 * the plant's record counts (master-data administrators), then the six phases as cards with "Continue". The phase
 * states read the unit's checks from context (empty on an error or a scope change).
 */
function GuideScreen({ title }: { title: string }) {
  const [unitId, setUnitId] = useGuideUnit();
  const guide = useGuideReadiness(unitId);
  const { canManageMasterData } = useCapabilities();
  const actions = (
    <>
      <GuideUnitSelect unitId={unitId} onChange={setUnitId} />
      {guide.storageKey && <CheckReadinessButton guide={guide} />}
    </>
  );
  return (
    <Page>
      <PageHeader eyebrow={GUIDE_EYEBROW} title={title} breadcrumbs={false} actions={actions} />
      {canManageMasterData && <PlantRecordsCard />}
      <ReadinessContext.Provider value={guide.snapshot}>
        <SetupPhaseCards unitId={unitId} />
      </ReadinessContext.Provider>
    </Page>
  );
}

/** An old `?phase=` or `#<phase>` link (the guide before 14 Dec 2026) opens that phase's sub page, keeping the unit. */
function useOldPhaseLink(): string | null {
  const { search, hash } = useLocation();
  const params = new URLSearchParams(search);
  const phase = phaseOfKey(params.get('phase') ?? hash.slice(1));
  return phase ? phasePath(phase.id, params.get('unitId') ?? '') : null;
}

/** Setup guide (page 43): the six phases of setting up a production unit, each opening its sub page with its steps. */
export function EquipmentSetupPage() {
  const capabilities = useCapabilities();
  const oldPhaseLink = useOldPhaseLink();
  const title = guideTitle();
  if (oldPhaseLink) return <Navigate replace to={oldPhaseLink} />;
  return (
    <PageGate title={title} allowed={capabilities.canReachMasterData} deniedText={GUIDE_DENIED} eyebrow={GUIDE_EYEBROW}>
      <GuideScreen title={title} />
    </PageGate>
  );
}
