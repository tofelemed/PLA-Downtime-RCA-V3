import { Link } from 'react-router-dom';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Button } from '@/features/ux-kit/controls/button';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { NumberText } from '@/features/ux-kit/number-text';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { useSiteWords } from '@/features/ux-kit/use-shows-sites';
import { StepReadinessBadge } from './readiness-status';
import { canOpenStep, GUIDE_STEPS, openRelatedLinks, stepHintOf, type SetupSelection, type SetupStep } from './setup-steps';
import { StepRecord } from './step-record';

const DENIED = 'Your role cannot open this page.';

interface StepPartProps {
  step: SetupStep;
  selection: SetupSelection;
  allowed: boolean;
  /** the guide's next step: its page button is the primary one */
  next: boolean;
}

/**
 * The step's buttons at the row end (owner 14 Dec 2026): its related pages, then its own page, grey and small; the next
 * step's page button is the primary one. A page the role cannot open keeps its button, disabled, the reason on hover; a
 * related page the role cannot open is left out (UI review 43.1: each link follows its page's own gate).
 */
function StepButtons({ step, selection, allowed, next }: StepPartProps) {
  const capabilities = useCapabilities();
  const reasonId = `setup-step-${step.id}-denied`;
  if (!allowed) {
    return (
      <>
        <DisabledReason id={reasonId} reason={DENIED} />
        <Button size="sm" variant="secondary" disabled aria-label={`Go to ${step.page}`} aria-describedby={reasonId}>
          {step.page}
        </Button>
      </>
    );
  }
  return (
    <>
      {openRelatedLinks(step, capabilities).map((link) => (
        <Button key={link.label} asChild size="sm" variant="secondary">
          <Link to={link.to}>{link.label}</Link>
        </Button>
      ))}
      <Button asChild size="sm" variant={next ? 'default' : 'secondary'}>
        <Link to={step.to(selection)} aria-label={`Go to ${step.page}`} data-next-step={next ? '' : undefined}>
          {step.page}
        </Link>
      </Button>
    </>
  );
}

/** What to do, what to check and (with its record) what is left: one line each, on the title's hover and focus. */
function StepTitle({ step, selection }: Omit<StepPartProps, 'allowed' | 'next'>) {
  const words = useSiteWords();
  const hint = stepHintOf(step, selection);
  const lines = [words(step.action), `Check: ${words(step.verify)}`, ...(hint ? [hint] : [])];
  return (
    <TooltipProvider delayDuration={300}>
      <Tooltip>
        <TooltipTrigger asChild>
          <h3 id={`setup-step-${step.id}`} tabIndex={0} className="cursor-help truncate rounded-sm text-[13px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {step.title}
          </h3>
        </TooltipTrigger>
        <TooltipContent className="max-w-[420px] space-y-1 text-xs" data-testid="setup-step-info">
          {lines.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

/**
 * One step of the phase as one compact row (owner 14 Dec 2026): its number muted, the title (what to do and the check on
 * hover), "Optional" and the readiness badge, and the step's buttons at the row end.
 */
export function SetupStepCard({ step, unitId, next = false }: { step: SetupStep; unitId: string; next?: boolean }) {
  const allowed = canOpenStep(step, useCapabilities());
  return (
    <li aria-labelledby={`setup-step-${step.id}`} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t py-2 first:border-t-0 first:pt-0 last:pb-0" data-testid={`setup-step-row-${step.id}`}>
      <span aria-hidden className="w-5 shrink-0 text-[13px] tabular-nums text-muted-foreground">
        <NumberText value={GUIDE_STEPS.indexOf(step) + 1} />
      </span>
      <StepRecord step={step} unitId={unitId} enabled={allowed}>
        {(selection) => (
          <>
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <StepTitle step={step} selection={selection} />
              {step.optional && <StatusBadge tone="neutral">Optional</StatusBadge>}
              <StepReadinessBadge stepId={step.id} />
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <StepButtons step={step} selection={selection} allowed={allowed} next={next} />
            </div>
          </>
        )}
      </StepRecord>
    </li>
  );
}
