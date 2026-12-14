import { labelOf, RCA_VERDICT_TONES } from '@/features/ux-kit/labels';
import { RCA_VERDICT_LABELS } from '@/features/ux-kit/labels/rca-labels';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon, toneOf } from '@/features/ux-kit/status-tone';

/** A CA2 verdict as sent, in the tone and glyph of the verdict map (Effective success, Not effective danger, Not enough evidence yet warning). */
export function ActionVerdictBadge({ verdict, testId = 'verdict-badge' }: { verdict: string; testId?: string }) {
  const tone = toneOf(RCA_VERDICT_TONES, verdict);
  return (
    <StatusBadge tone={tone} icon={toneIcon(tone)} data-testid={testId}>
      {labelOf(RCA_VERDICT_LABELS, verdict)}
    </StatusBadge>
  );
}
