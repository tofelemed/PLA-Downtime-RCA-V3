import { useLocation } from 'react-router-dom';
import { resolveView } from '@/features/pla-analytics/model/view-modes';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { Section } from '@/features/ux-kit/page-layout';
import { GoLiveCard } from './go-live-card';
import { nextStepId } from './next-step';
import { useReadinessChecks } from './readiness-context';
import { SetupPhaseProgress, PHASE_VIEWS } from './setup-phase-progress';
import { SetupStepCard } from './setup-step-card';
import { SETUP_PHASES, stepsOfPhase, type SetupPhase } from './setup-steps';

function phaseOf(asked: string | null): SetupPhase {
  const id = resolveView(PHASE_VIEWS.options, asked);
  return SETUP_PHASES.find((phase) => phase.id === id) ?? SETUP_PHASES[0];
}

/** The shown phase's steps, one compact row each; the guide's next step (from the unit's checks) has the primary button. */
function PhaseSteps({ phase, unitId }: { phase: SetupPhase; unitId: string }) {
  const next = nextStepId(useReadinessChecks(), useCapabilities());
  return (
    <ol aria-label={`${phase.title} steps`} className="border-t pt-3">
      {stepsOfPhase(phase.id).map((step) => (
        <SetupStepCard key={step.id} step={step} unitId={unitId} next={step.id === next} />
      ))}
    </ol>
  );
}

/**
 * The guide's six phases (owner 14 Dec 2026): one card, the phases as a progress line on top (`?phase=`, the first by
 * default) and the shown phase's steps under it. After "Validate inputs" the go-live gate of the chosen unit (7.8).
 */
export function SetupPhaseView({ unitId }: { unitId: string }) {
  const location = useLocation();
  const phase = phaseOf(new URLSearchParams(location.search).get(PHASE_VIEWS.param));
  return (
    <>
      <Section framed title="Setup phases" titleHidden attributes={{ 'data-testid': 'setup-phases-card' }}>
        <SetupPhaseProgress current={phase} />
        <PhaseSteps phase={phase} unitId={unitId} />
      </Section>
      {phase.id === 'validation' && <GoLiveCard unitId={unitId} />}
    </>
  );
}
