import type { ResidualState } from '@/api/v2/types/period-overview';

/**
 * Residual-state flags of a slice in priority order (page 10 ruling 14): a blocking state wins over a closed one, the
 * closed ones over overproduction and not computable. The words and tones are the period grid's (`RESIDUAL_LABELS`,
 * `RESIDUAL_STATE_TONES`), so the period page and its grid say the same for the same flags (pla-sme M1).
 */
const STATE_ORDER: readonly ResidualState[] = ['conflict', 'over_accounted', 'unaccounted', 'within_tolerance', 'balanced', 'overproduction', 'not_computable'];

/** Flags that only state the residual; the residual badge says them, so they are not repeated as status text. */
export const RESIDUAL_STATE_FLAGS: ReadonlySet<string> = new Set(STATE_ORDER);

/** The residual state the server's flags carry — nothing is compared in the browser; null without a state flag. */
export function residualStateOf(flags: readonly string[]): ResidualState | null {
  return STATE_ORDER.find((state) => flags.includes(state)) ?? null;
}
