import { ResidualBadge } from '@/features/ux-kit/residual-badge';
import { residualStateOf } from '../model/residual-state';

/**
 * The residual's state from the server's flags in the period grid's words, tone and glyph (page 10 ruling 14:
 * "Balanced" ✓, "Unaccounted" ⚠ …, `RESIDUAL_LABELS`, `RESIDUAL_STATE_TONES`). Nothing without a state flag. Also in the
 * approve dialog's summary.
 */
export function ResidualStateBadge({ flags }: { flags: readonly string[] }) {
  const state = residualStateOf(flags);
  if (!state) return null;
  return <ResidualBadge state={state} data-testid="residual-state" data-state={state} />;
}
