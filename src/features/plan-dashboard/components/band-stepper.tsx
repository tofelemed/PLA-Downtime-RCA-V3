import { useId, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/** Where a step goes: an address (a link, so it opens in a new tab too) or a command. */
export type StepAction = { to: string; state?: unknown } | { onClick: () => void };

export interface BandStepperProps {
  label: string;
  /** why the step is not possible; null = enabled */
  reason: string | null;
  action: StepAction;
  children: ReactNode;
  /** test id and data attributes of the step (e.g. `data-period-id`) */
  attrs?: Readonly<Record<string, string>>;
}

const STEP_CLASS = 'h-9 w-9';

interface ButtonStepProps extends Omit<BandStepperProps, 'action'> {
  onClick?: () => void;
}

/** A command step; without a target it stays the same focusable button, its reason the tooltip and the description (X9). */
function ButtonStep({ label, reason, onClick, children, attrs }: ButtonStepProps) {
  const reasonId = useId();
  const blocked = reason !== null;
  return (
    <span title={reason ?? undefined}>
      <Button
        type="button"
        variant="outline"
        size="icon"
        className={cn(STEP_CLASS, blocked && 'cursor-not-allowed opacity-50')}
        aria-label={label}
        aria-disabled={blocked || undefined}
        title={reason ?? undefined}
        aria-describedby={blocked ? reasonId : undefined}
        onClick={blocked ? undefined : onClick}
        {...attrs}
      >
        {children}
      </Button>
      {blocked && (
        <span id={reasonId} className="sr-only">
          {reason}
        </span>
      )}
    </span>
  );
}

/**
 * ‹ or › beside an object page's selector (owner band rule; page 9 rulings 4, 9.14; page 10 ruling 3). A step to an
 * address is a link; without a step it stays focusable, so keyboard and touch users reach its reason (the X9 pattern):
 * `aria-disabled`, the reason as the tooltip and the button's description, and a press does nothing.
 */
export function BandStepper({ label, reason, action, children, attrs }: BandStepperProps) {
  if (reason === null && 'to' in action) {
    return (
      <Button asChild variant="outline" size="icon" className={STEP_CLASS}>
        <Link to={action.to} state={action.state} aria-label={label} {...attrs}>
          {children}
        </Link>
      </Button>
    );
  }
  return (
    <ButtonStep label={label} reason={reason} onClick={'onClick' in action ? action.onClick : undefined} attrs={attrs}>
      {children}
    </ButtonStep>
  );
}
