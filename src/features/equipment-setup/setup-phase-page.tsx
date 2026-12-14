import { Navigate, useLocation, useParams } from 'react-router-dom';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { PageGate } from '@/features/admin/shared/page-gate';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { ReadinessCard } from './equipment-readiness';
import { GoLiveCard } from './go-live-card';
import { GUIDE_DENIED, GUIDE_EYEBROW, GUIDE_PATH, guidePath, guideTitle, phaseNumber, phaseOfKey } from './guide-paths';
import { GuideUnitSelect } from './guide-unit-select';
import { PhaseStepsCard } from './phase-steps-card';
import { ReadinessContext } from './readiness-context';
import type { SetupPhase } from './setup-steps';
import { checksOfPhase } from './readiness-rows';
import { useGuideReadiness, type GuideReadiness } from './use-guide-readiness';
import { useGuideUnit } from './use-guide-unit';

/** The Readiness card: with a unit, unless the checks are in and none is this phase's (Validate inputs: its Go live card). */
function showsReadiness(guide: GuideReadiness, phase: SetupPhase): boolean {
  if (!guide.storageKey) return false;
  return !guide.snapshot || checksOfPhase(guide.snapshot.checks, phase.id).length > 0;
}

/**
 * A phase's sub page: "Setup guide › 2 · Define production rules", the guide clickable (keeping the unit), the unit top
 * right; the phase's steps, the go-live gate after "Validate inputs" (7.8), and with a unit this phase's readiness checks.
 */
function PhaseScreen({ phase }: { phase: SetupPhase }) {
  const [unitId, setUnitId] = useGuideUnit();
  const guide = useGuideReadiness(unitId);
  const { number } = useNumberFormat();
  return (
    <Page>
      <PageHeader
        parent={{ to: guidePath(unitId), label: guideTitle() }}
        title={`${number(phaseNumber(phase))} · ${phase.title}`}
        actions={<GuideUnitSelect unitId={unitId} onChange={setUnitId} />}
      />
      <ReadinessContext.Provider value={guide.snapshot}>
        <PhaseStepsCard phase={phase} unitId={unitId} />
      </ReadinessContext.Provider>
      {phase.id === 'validation' && <GoLiveCard unitId={unitId} />}
      {showsReadiness(guide, phase) && <ReadinessCard guide={guide} phase={phase.id} />}
    </Page>
  );
}

/** `/equipment-setup/phase/:phaseKey` (owner 14 Dec 2026), the guide's gate; an unknown phase opens the guide. */
export function EquipmentSetupPhasePage() {
  const capabilities = useCapabilities();
  const { phaseKey } = useParams();
  const location = useLocation();
  const phase = phaseOfKey(phaseKey);
  if (!phase) return <Navigate replace to={{ pathname: GUIDE_PATH, search: location.search }} />;
  return (
    <PageGate title={guideTitle()} allowed={capabilities.canReachMasterData} deniedText={GUIDE_DENIED} eyebrow={GUIDE_EYEBROW}>
      <PhaseScreen key={phase.id} phase={phase} />
    </PageGate>
  );
}
