import { useId } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/features/ux-kit/controls/button';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';

export interface ProposeButtonProps {
  /** the accessible name, naming the card ("Propose a change to Triggers") */
  label: string;
  /** the new version at the card's step, for manager approvers */
  to: string;
  /** why the reader may not propose: the button stays, closed, with this reason on hover (owner 13 Dec 2026) */
  blockedReason: string | null;
}

/**
 * "Propose" at the right end of a rule card's head (owner 14 Dec 2026): small and grey; it opens the new version at the
 * card's step. A new version is sent for a second manager's approval, so the word is Propose, not Edit.
 */
export function ProposeButton({ label, to, blockedReason }: ProposeButtonProps) {
  const reasonId = useId();
  if (blockedReason) {
    return (
      <>
        <Button size="sm" variant="secondary" disabled aria-label={label} aria-describedby={reasonId}>
          Propose
        </Button>
        <DisabledReason id={reasonId} reason={blockedReason} />
      </>
    );
  }
  return (
    <Button size="sm" variant="secondary" asChild>
      <Link to={to} aria-label={label}>
        Propose
      </Link>
    </Button>
  );
}
