/**
 * The realised difference of an action's verification, in words (controller ruling F3b, which replaces ruling 23.8).
 * The server sends expected − observed as text: the baseline's expected count (or downtime) scaled to the verification
 * window by its run hours (a window known not to have run expects nothing; by its days only when the baseline has no run
 * hours or the window's run time is unknown; owner and controller, 13 Nov 2026; the approved corrected baseline when there
 * is one, like the verdict; owner, 13 Nov 2026), against what was observed. The word
 * carries the direction, so no minus is shown; the number is the magnitude as sent. Shared by the cause portfolio
 * (page 23), the investigation's outcome card and the action row.
 */
export type RealizedDirection = 'better' | 'worse' | 'same';

export const AS_EXPECTED = 'As expected';

/**
 * How "expected" is scaled, in the helps of the cause portfolio, the outcome card and the actions card (owner and
 * controller, 13 Nov 2026), and which baseline is scaled: the approved correction, like the verdict (owner, 13 Nov 2026).
 */
export const REALIZED_SCALING =
  'The baseline’s expected count (or downtime) is scaled to the verification window by run hours, the same run hours as the effectiveness verdict; when nothing ran in the window, nothing was expected. Calendar days are used instead when the baseline has no run hours or the window’s run time is not known (no state data). When state data covers only part of the window, the figure is less certain; the verdict says so. An approved baseline correction replaces the counted baseline, as in the verdict.';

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
