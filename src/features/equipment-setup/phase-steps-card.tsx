import { useCapabilities } from '@/features/auth/use-capabilities';
import { Section } from '@/features/ux-kit/page-layout';
import { continueStepId } from './next-step';
import { useReadinessChecks } from './readiness-context';
import { SetupStepCard } from './setup-step-card';
import { stepsOfPhase, type SetupPhase } from './setup-steps';

/**
 * A phase's steps in order (owner 14 Dec 2026), one compact row each, in one card "Steps"; the step the guide's
 * "Continue" leads to has the primary button.
 */
export function PhaseStepsCard({ phase, unitId }: { phase: SetupPhase; unitId: string }) {
  const next = continueStepId(useReadinessChecks(), useCapabilities(), Boolean(unitId));
  return (
    <Section framed title="Steps" attributes={{ 'data-testid': 'setup-steps-card' }}>
      <ol aria-label={`${phase.title} steps`}>
        {stepsOfPhase(phase.id).map((step) => (
          <SetupStepCard key={step.id} step={step} unitId={unitId} next={step.id === next} />
        ))}
      </ol>
    </Section>
  );
}
