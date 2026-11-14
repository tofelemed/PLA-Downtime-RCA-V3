import { labelOf } from '@/features/ux-kit/labels';
import { RCA_VERDICT_LABELS } from '@/features/ux-kit/labels/rca-labels';
import { RCA_VERDICT_TONES } from '@/features/ux-kit/labels/status-tones';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon, toneOf } from '@/features/ux-kit/status-tone';

/**
 * An effectiveness verdict as one badge: its word and tone from the one verdict map (page 19 ruling 10: Effective success,
 * Not effective danger, Not enough evidence yet warning), wherever the stored verdict shows (UI review 42.9).
 */
export function VerdictBadge({ verdict }: { verdict: string }) {
  const tone = toneOf(RCA_VERDICT_TONES, verdict);
  return (
    <StatusBadge tone={tone} icon={toneIcon(tone)}>
      {labelOf(RCA_VERDICT_LABELS, verdict)}
    </StatusBadge>
  );
}
