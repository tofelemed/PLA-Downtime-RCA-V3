import type { ResidualState } from '@/api/v2/types/period-overview';
import { ResidualBadge } from '@/features/ux-kit/residual-badge';

/**
 * The residual's state in the period grid's words, tone and glyph ("Balanced" ✓, "Within tolerance" ✓, "Unaccounted" ⚠ …,
 * `RESIDUAL_LABELS`, `RESIDUAL_STATE_TONES`). The state is the period summary's `residualState` (UI review 10.1, X22),
 * or, in the equation layout of an older server without a statement, the slice's state flag. Nothing while unknown.
 */
export function ResidualStateBadge({ state }: { state: ResidualState | null }) {
  if (!state) return null;
  return <ResidualBadge state={state} data-testid="residual-state" data-state={state} />;
}
