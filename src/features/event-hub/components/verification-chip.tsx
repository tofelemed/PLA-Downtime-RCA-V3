import { useMemo } from 'react';
import type { ProductionEventView } from '@/api/v2/types/events';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { actorText } from '@/features/ux-kit/labels/actor-labels';
import { useUserNames } from '@/features/ux-kit/labels/use-user-names';
import { StatusIcon } from '@/lib/icons';

/** Design system §4: not checked is "unknown" — the unknown status colours and the dashed glyph, never a pass or a fail. */
const UNKNOWN_CLASS = 'border-status-unknown-fg/30 bg-status-unknown-bg text-status-unknown-fg';

export interface VerificationChipProps {
  event: ProductionEventView;
  /** opt-in (page 30 ruling 5): the event strip — "Verified" without the name (the Coding verification card names it) */
  variant?: 'default' | 'strip';
}

/**
 * E-10: SME D13 supervisor verification of a stop's coding as a chip next to its states ("Verified by A. Karimi" /
 * "Not verified", unknown tone with its glyph), from the server's verification record; nothing for other events.
 */
export function VerificationChip({ event, variant = 'default' }: VerificationChipProps) {
  const verification = event.verification;
  const ids = useMemo(() => [verification?.verifiedBy ?? null], [verification]);
  const users = useUserNames(ids);
  if (event.classification.physicalType !== 'downtime' || !verification) return null;
  if (!verification.verifiedAt) {
    return (
      <StatusBadge tone="neutral" icon={StatusIcon.pending} className={UNKNOWN_CLASS} data-tone="unknown" data-testid="verification-chip" data-verified="false">
        Not verified
      </StatusBadge>
    );
  }
  return (
    <StatusBadge tone="success" icon={toneIcon('success')} data-testid="verification-chip" data-verified="true">
      {variant === 'strip' ? 'Verified' : `Verified by ${actorText({ id: verification.verifiedBy }, users.nameOf)}`}
    </StatusBadge>
  );
}
