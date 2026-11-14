import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';

/**
 * Active / deactivated as a word on a badge (status is never colour-only): Active is the info tone with its glyph,
 * Deactivated neutral with none, a state rather than an alarm (design system §13 rule 5, page 60 ruling 7).
 */
export function UserStatusBadge({ isActive }: { isActive: boolean }) {
  const tone = isActive ? 'info' : 'neutral';
  return (
    <StatusBadge tone={tone} icon={toneIcon(tone)}>
      {isActive ? 'Active' : 'Deactivated'}
    </StatusBadge>
  );
}
