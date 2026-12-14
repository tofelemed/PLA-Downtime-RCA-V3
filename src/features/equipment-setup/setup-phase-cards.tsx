import { Link } from 'react-router-dom';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { Button } from '@/features/ux-kit/controls/button';
import { NumberText } from '@/features/ux-kit/number-text';
import { Section } from '@/features/ux-kit/page-layout';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { useLatestLinkClick } from '@/features/ux-kit/use-latest-link-click';
import type { AddressParts } from '@/features/ux-kit/use-latest-search-params';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { cn } from '@/lib/utils';
import { phaseNumber, phaseOfStep, phasePath } from './guide-paths';
import { continueStepId } from './next-step';
import { phaseState } from './phase-state';
import { useReadinessChecks } from './readiness-context';
import { SETUP_PHASES, setupStep, stepsOfPhase, type SetupPhase, type SetupPhaseId } from './setup-steps';

const CARD_CLASS =
  'flex h-full min-w-0 flex-col justify-between gap-3 rounded-lg border bg-card p-3 no-underline transition-colors hover:border-border-strong hover:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

/** The unit of the address as it is at click time (filter race review). */
const unitOf = (address: AddressParts) => new URLSearchParams(address.search).get('unitId') ?? '';

/** The phase's state from the unit's checks ("3 of 4 ready", "Not started", "Ready"); its step count while none covers it. */
function PhaseStateBadge({ phase }: { phase: SetupPhase }) {
  const { number } = useNumberFormat();
  const state = phaseState(useReadinessChecks(), phase.id);
  if (!state) {
    const count = stepsOfPhase(phase.id).length;
    return <span className="text-xs text-muted-foreground">{number(count)} {count === 1 ? 'step' : 'steps'}</span>;
  }
  if (state.kind === 'ready') return <StatusBadge tone="success">Ready</StatusBadge>;
  if (state.kind === 'not-started') return <StatusBadge tone="neutral">Not started</StatusBadge>;
  return <StatusBadge tone="warning">{number(state.ready)} of {number(state.total)} ready</StatusBadge>;
}

interface PhaseCardProps {
  phase: SetupPhase;
  unitId: string;
  /** the phase "Continue" leads to: its card has the action colour's edge */
  current: boolean;
}

/** One phase: its number and name, its state; the purpose on hover; the whole card opens the phase's sub page. */
function PhaseCard({ phase, unitId, current }: PhaseCardProps) {
  const latestClick = useLatestLinkClick();
  return (
    <li className="min-w-0">
      <Link
        to={phasePath(phase.id, unitId)}
        onClick={latestClick((address) => phasePath(phase.id, unitOf(address)))}
        title={phase.description}
        className={cn(CARD_CLASS, current && 'border-primary')}
        data-testid={`setup-phase-${phase.id}`}
      >
        <span className="text-[13px] font-semibold leading-snug text-foreground">
          <span aria-hidden className="me-1.5 tabular-nums text-muted-foreground">
            <NumberText value={phaseNumber(phase)} />
          </span>
          <span data-testid="setup-phase-title">{phase.title}</span>
        </span>
        <span aria-label="Phase state" className="flex">
          <PhaseStateBadge phase={phase} />
        </span>
      </Link>
    </li>
  );
}

/** "Continue: <step>" (primary, small): opens the phase of the step to do next; none when there is none. */
function ContinueButton({ stepId, unitId }: { stepId: string | null; unitId: string }) {
  const latestClick = useLatestLinkClick();
  if (!stepId) return null;
  const phase = phaseOfStep(stepId).id;
  return (
    <Button asChild size="sm">
      <Link to={phasePath(phase, unitId)} onClick={latestClick((address) => phasePath(phase, unitOf(address)))} data-testid="setup-continue">
        Continue: {setupStep(stepId).title}
      </Link>
    </Button>
  );
}

/**
 * The guide's landing body (owner 14 Dec 2026): the six phases as cards in work order, each opening its sub page, and
 * one "Continue" at the card head's right end for the step to do next (from the unit's checks; without a unit the first
 * plant-level step). No step lists and no readiness table here.
 */
export function SetupPhaseCards({ unitId }: { unitId: string }) {
  const next = continueStepId(useReadinessChecks(), useCapabilities(), Boolean(unitId));
  const currentPhase: SetupPhaseId | null = next ? phaseOfStep(next).id : null;
  return (
    <Section framed title="Setup phases" actions={<ContinueButton stepId={next} unitId={unitId} />} attributes={{ 'data-testid': 'setup-phases-card' }}>
      <nav aria-label="Setup phases">
        <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {SETUP_PHASES.map((phase) => (
            <PhaseCard key={phase.id} phase={phase} unitId={unitId} current={phase.id === currentPhase} />
          ))}
        </ol>
      </nav>
    </Section>
  );
}
