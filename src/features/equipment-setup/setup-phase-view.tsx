import { useLocation } from 'react-router-dom';
import { ViewRow } from '@/features/pla-analytics/components/view-row';
import { nextViewMode, resolveView, viewHref, type ViewMode } from '@/features/pla-analytics/model/view-modes';
import { PageFootStrip } from '@/features/ux-kit/band';
import { Section } from '@/features/ux-kit/page-layout';
import { useLatestLinkClick } from '@/features/ux-kit/use-latest-link-click';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { GoLiveCard } from './go-live-card';
import { SetupStepCard } from './setup-step-card';
import { SETUP_PHASES, stepsOfPhase, type SetupPhase } from './setup-steps';
import { stepsHelp } from './steps-help';

const PARAM = 'phase';
/** The six phases in work order, named by their titles without numbers (ruling 6). */
const PHASE_VIEWS: readonly ViewMode[] = SETUP_PHASES.map((phase) => ({ value: phase.id, label: phase.title }));

function phaseOf(asked: string | null): SetupPhase {
  const id = resolveView(PHASE_VIEWS, asked);
  return SETUP_PHASES.find((phase) => phase.id === id) ?? SETUP_PHASES[0];
}

/** The chosen phase's steps in one titleless card: "n steps" and the help in its head (ruling 7). */
function PhaseSteps({ phase, unitId }: { phase: SetupPhase; unitId: string }) {
  const { number } = useNumberFormat();
  const steps = stepsOfPhase(phase.id);
  const count = <span className="text-sm text-muted-foreground">{number(steps.length)} {steps.length === 1 ? 'step' : 'steps'}</span>;
  return (
    <Section framed titleHidden title={phase.title} titleAside={count} help={stepsHelp(phase, number)}>
      <ol aria-label={`${phase.title} steps`}>
        {steps.map((step) => <SetupStepCard key={step.id} step={step} unitId={unitId} />)}
      </ol>
    </Section>
  );
}

/**
 * The guide's six phases as a view row (`?phase=`, page 43 rulings 6, 7 and 16): one phase at a time, the first by
 * default, and the foot strip "Next: <phase> →" keeping the unit (none on the last phase). After "Validate inputs" the
 * go-live gate of the chosen unit (7.8).
 */
export function SetupPhaseView({ unitId }: { unitId: string }) {
  const location = useLocation();
  const asked = new URLSearchParams(location.search).get(PARAM);
  const phase = phaseOf(asked);
  const next = nextViewMode(PHASE_VIEWS, phase.id);
  const latestClick = useLatestLinkClick();
  return (
    <>
      <ViewRow label="Setup phases" param={PARAM} options={PHASE_VIEWS} />
      <PhaseSteps phase={phase} unitId={unitId} />
      {phase.id === 'validation' && <GoLiveCard unitId={unitId} />}
      {next && (
        <PageFootStrip
          next={{
            to: viewHref(location, { param: PARAM, options: PHASE_VIEWS }, next.value),
            label: next.label,
            onClick: latestClick((address) => viewHref(address, { param: PARAM, options: PHASE_VIEWS }, next.value)),
          }}
        />
      )}
    </>
  );
}
