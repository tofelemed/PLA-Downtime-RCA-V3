import { Link } from 'react-router-dom';
import { Button } from '@/features/ux-kit/controls/button';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { NumberText } from '@/features/ux-kit/number-text';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { useSiteWords } from '@/features/ux-kit/use-shows-sites';
import { StepReadinessBadge } from './readiness-status';
import { canOpenStep, GUIDE_STEPS, openRelatedLinks, stepHintOf, type SetupSelection, type SetupStep } from './setup-steps';
import { StepRecord } from './step-record';

const DENIED = 'Your role cannot open this page.';

/**
 * The step's page outlined with ↗ (its name visible, "Go to <page>" for screen readers) and its related pages flat with
 * ↗; no primary (ruling 8). A page the role cannot open keeps its button, disabled, with the reason beside it; a related
 * page the role cannot open is left out (UI review 43.1: each link follows its page's own gate).
 */
function StepLinks({ step, selection, allowed }: { step: SetupStep; selection: SetupSelection; allowed: boolean }) {
  const capabilities = useCapabilities();
  const reasonId = `setup-step-${step.id}-denied`;
  if (!allowed) {
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Button size="sm" variant="outline" disabled aria-label={`Go to ${step.page}`} aria-describedby={reasonId}>
          {step.page}
          <ExitGlyph />
        </Button>
        <DisabledReason id={reasonId} reason={DENIED} />
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
      <Button asChild size="sm" variant="outline">
        <Link to={step.to(selection)} aria-label={`Go to ${step.page}`}>
          {step.page}
          <ExitGlyph />
        </Link>
      </Button>
      {openRelatedLinks(step, capabilities).map((link) => (
        <Link key={link.label} to={link.to} className="text-sm font-medium text-primary hover:underline">
          {link.label}
          <ExitGlyph />
        </Link>
      ))}
    </div>
  );
}

/** The step's hint (S5: what is left on its record once the guide links it) and its links. */
function StepFoot({ step, selection, allowed }: { step: SetupStep; selection: SetupSelection; allowed: boolean }) {
  const hint = stepHintOf(step, selection);
  return (
    <>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      <div className="pt-1">
        <StepLinks step={step} selection={selection} allowed={allowed} />
      </div>
    </>
  );
}

/** One step of the phase (ruling 7): its number muted, title, "Optional", the readiness badge, what to do, the check, the links. */
export function SetupStepCard({ step, unitId }: { step: SetupStep; unitId: string }) {
  const allowed = canOpenStep(step, useCapabilities());
  const words = useSiteWords();
  return (
    <li aria-labelledby={`setup-step-${step.id}`} className="grid grid-cols-[1.75rem_minmax(0,1fr)] gap-2 border-t py-3.5 first:border-t-0 first:pt-1">
      <span aria-hidden className="pt-0.5 text-sm tabular-nums text-muted-foreground">
        <NumberText value={GUIDE_STEPS.indexOf(step) + 1} />
      </span>
      <div className="min-w-0 space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <h3 id={`setup-step-${step.id}`} className="font-semibold">{step.title}</h3>
          {step.optional && <StatusBadge tone="neutral">Optional</StatusBadge>}
          <StepReadinessBadge stepId={step.id} />
        </div>
        <p className="text-sm">{words(step.action)}</p>
        <p className="text-sm text-muted-foreground"><span className="font-semibold text-foreground">Check:</span> {words(step.verify)}</p>
        <StepRecord step={step} unitId={unitId} enabled={allowed}>
          {(selection) => <StepFoot step={step} selection={selection} allowed={allowed} />}
        </StepRecord>
      </div>
    </li>
  );
}
