import { useId } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { StatusIcon } from '@/lib/icons';

export interface GrantFooterProps {
  onCancel: () => void;
  onGrant: () => void;
  pending: boolean;
  /** why Grant access is closed (shown on hover); null when it may be sent */
  blocked: string | null;
}

/** The foot of a grant dialog: Cancel (grey), then Grant access (primary), its closed reason on hover. */
export function GrantFooter({ onCancel, onGrant, pending, blocked }: GrantFooterProps) {
  const reasonId = useId();
  return (
    <>
      <DisabledReason id={reasonId} reason={blocked} />
      <Button variant="secondary" onClick={onCancel} disabled={pending}>
        Cancel
      </Button>
      <Button onClick={onGrant} disabled={Boolean(blocked) || pending} aria-describedby={blocked ? reasonId : undefined} aria-busy={pending || undefined}>
        {pending && <StatusIcon.loading aria-hidden="true" className="animate-spin" />}
        Grant access
      </Button>
    </>
  );
}
