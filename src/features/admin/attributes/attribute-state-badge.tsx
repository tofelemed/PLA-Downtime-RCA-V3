import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';

/** In use is the info tone with its glyph, Hidden neutral (design system §13 rule 5, page 62 ruling 11). */
export function AttributeStateBadge({ active }: { active: boolean }) {
  const tone = active ? 'info' : 'neutral';
  return (
    <StatusBadge tone={tone} icon={toneIcon(tone)}>
      {active ? 'In use' : 'Hidden'}
    </StatusBadge>
  );
}
