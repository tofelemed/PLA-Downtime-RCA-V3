/**
 * The realised difference of an action's verification, in words (controller ruling F3b, which replaces ruling 23.8).
 * The server sends expected − observed as text: the baseline's expected count (or downtime) scaled to the verification
 * window by its run hours (by its days when either window has no run time recorded; owner, 13 Nov 2026), against what
 * was observed. The word carries the direction, so no minus is shown; the number is the magnitude as sent. Shared by
 * the cause portfolio (page 23), the investigation's outcome card and the action row.
 */
export type RealizedDirection = 'better' | 'worse' | 'same';

export const AS_EXPECTED = 'As expected';

/** How "expected" is scaled, in the helps of the cause portfolio, the outcome card and the actions card (owner, 13 Nov 2026). */
export const REALIZED_SCALING =
  'The baseline’s expected count (or downtime) is scaled to the verification window by run hours, the same run hours as the effectiveness verdict, or by calendar days when the baseline or the verification window has no run time recorded.';

/** Direction and magnitude of the server's figure: text only, no arithmetic. */
export function realizedDirection(difference: string): { direction: RealizedDirection; magnitude: string } {
  const text = difference.trim();
  const magnitude = text.replace(/^[-+]/, '');
  if (/^0*\.?0*$/.test(magnitude)) return { direction: 'same', magnitude };
  return { direction: text.startsWith('-') ? 'worse' : 'better', magnitude };
}

const WORDS: Readonly<Record<string, Record<Exclude<RealizedDirection, 'same'>, string>>> = {
  recurrences: { better: 'fewer recurrences than expected', worse: 'more recurrences than expected' },
  downtime_seconds: { better: 'less downtime than expected', worse: 'more downtime than expected' },
};

/** "fewer recurrences than expected" / "more downtime than expected"; an unknown metric reads "better / worse than expected". */
export function realizedWords(metric: string, direction: Exclude<RealizedDirection, 'same'>): string {
  return WORDS[metric]?.[direction] ?? `${direction} than expected`;
}
