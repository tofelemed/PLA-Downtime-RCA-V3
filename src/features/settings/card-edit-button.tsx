import { useId } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/features/ux-kit/controls/button';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';

export interface CardEditButtonProps {
  /** the accessible name, naming the card ("Edit reporting week") */
  label: string;
  /** why the reader may not edit: the button stays, closed, with this reason on hover (owner 13 Dec 2026) */
  blockedReason: string | null;
  /** opens the card's edit dialog */
  onClick?: () => void;
  /** or leads to the record's edit page */
  to?: string;
  /** the button's word; default "Edit" ("Propose change" on a rule a second person approves) */
  text?: string;
  testId?: string;
}

/**
 * "Edit" at the right end of a setting card's head (owner 14 Dec 2026): small and grey; closed with the reason on hover
 * for a reader who may not change the card.
 */
export function CardEditButton({ label, blockedReason, onClick, to, text = 'Edit', testId }: CardEditButtonProps) {
  const reasonId = useId();
  if (blockedReason) {
    return (
      <>
        <Button size="sm" variant="secondary" disabled aria-label={label} aria-describedby={reasonId} data-testid={testId}>
          {text}
        </Button>
        <DisabledReason id={reasonId} reason={blockedReason} />
      </>
    );
  }
  if (to) {
    return (
      <Button size="sm" variant="secondary" asChild>
        <Link to={to} aria-label={label} data-testid={testId}>
          {text}
        </Link>
      </Button>
    );
  }
  return (
    <Button size="sm" variant="secondary" onClick={onClick} aria-label={label} data-testid={testId}>
      {text}
    </Button>
  );
}
