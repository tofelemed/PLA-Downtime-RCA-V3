import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';

/**
 * "Active" / "Retired" as a badge with a word (never colour alone): Active is the info tone with its glyph, Retired
 * neutral (design system §13 rule 5, pages 43–63 C-2). A version "In force" is `InForceBadge`.
 */
export function RecordStatusBadge({ retired }: { retired: boolean }) {
  const tone = retired ? 'neutral' : 'info';
  return (
    <StatusBadge tone={tone} icon={toneIcon(tone)}>
      {retired ? 'Retired' : 'Active'}
    </StatusBadge>
  );
}
