import type { ResidualState } from '@/api/v2/types/period-overview';
import { RESIDUAL_LABELS, RESIDUAL_STATE_TONES } from './labels';
import { StatusBadge, type StatusBadgeProps } from './status-badge';
import { toneIcon, toneOf } from './status-tone';

export type ResidualBadgeProps = Omit<StatusBadgeProps, 'tone' | 'icon' | 'children'> & {
  state: ResidualState | null;
  /** an unknown balance reads "Not computable", as the server counts it, instead of "—" (UI review 6.5); off by default */
  unknownAsNotComputable?: boolean;
};

/** The state of a period's plan-ledger balance as tone, glyph and word (page 6 ruling 8); "—" when not known. */
export function ResidualBadge({ state, unknownAsNotComputable = false, ...rest }: ResidualBadgeProps) {
  const shown = state ?? (unknownAsNotComputable ? 'not_computable' : null);
  if (!shown) return <>—</>;
  const tone = toneOf(RESIDUAL_STATE_TONES, shown);
  return (
    <StatusBadge tone={tone} icon={toneIcon(tone)} {...rest}>
      {RESIDUAL_LABELS[shown]}
    </StatusBadge>
  );
}
