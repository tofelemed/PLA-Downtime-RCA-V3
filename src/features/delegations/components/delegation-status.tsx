import { InForceBadge } from '@/features/ux-kit/in-force-badge';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import type { DelegationState } from '../model/delegation-state';

const WORDS: Readonly<Record<Exclude<DelegationState, 'in_force'>, string>> = { revoked: 'Revoked', planned: 'Planned', ended: 'Ended' };

/**
 * The state as a badge with its word: "In force" from the server's mark (the shared `InForceBadge`, success with its
 * glyph, pages 43–63 X-4); Planned, Ended and Revoked neutral, records rather than alarms.
 */
export function DelegationStatusBadge({ state }: { state: DelegationState }) {
  if (state === 'in_force') return <InForceBadge />;
  return <StatusBadge tone="neutral">{WORDS[state]}</StatusBadge>;
}
