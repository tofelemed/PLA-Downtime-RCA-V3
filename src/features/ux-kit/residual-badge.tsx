import type { ResidualState } from '@/api/v2/types/period-overview';
import { RESIDUAL_LABELS, RESIDUAL_STATE_TONES } from './labels';
import { StatusBadge, type StatusBadgeProps } from './status-badge';
import { toneIcon, toneOf } from './status-tone';

export type ResidualBadgeProps = Omit<StatusBadgeProps, 'tone' | 'icon' | 'children'> & { state: ResidualState | null };

/** The state of a period's plan-ledger balance as tone, glyph and word (page 6 ruling 8); "—" when not known. */
export function ResidualBadge({ state, ...rest }: ResidualBadgeProps) {
  if (!state) return <>—</>;
  const tone = toneOf(RESIDUAL_STATE_TONES, state);
  return (
    <StatusBadge tone={tone} icon={toneIcon(tone)} {...rest}>
      {RESIDUAL_LABELS[state]}
    </StatusBadge>
  );
}
