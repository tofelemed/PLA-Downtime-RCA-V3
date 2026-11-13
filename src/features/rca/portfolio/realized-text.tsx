import type { RcaPortfolioRowView } from '@/api/v2/types/rca-portfolio';
import { DurationText } from '@/features/ux-kit/duration-text';
import { plural } from '@/features/ux-kit/format/plural';
import { QUANTITY_DIGITS } from '@/features/ux-kit/format/units';
import { NumberText } from '@/features/ux-kit/number-text';

type RealizedEntry = RcaPortfolioRowView['realized'][number];
type Direction = 'better' | 'worse' | 'same';

/**
 * The direction of the server's figure and its magnitude as sent (text only, no arithmetic): expected − observed, so a
 * leading minus means more than expected and an all-zero figure means as expected.
 */
function directionOf(difference: string): { direction: Direction; magnitude: string } {
  const text = difference.trim();
  const magnitude = text.replace(/^[-+]/, '');
  if (/^0*\.?0*$/.test(magnitude)) return { direction: 'same', magnitude };
  return { direction: text.startsWith('-') ? 'worse' : 'better', magnitude };
}

/** "fewer recurrences" / "more recurrences"; "less downtime" / "more downtime" (controller ruling F3b). */
const WORDS: Readonly<Record<RealizedEntry['metric'], Record<Exclude<Direction, 'same'>, string>>> = {
  recurrences: { better: 'fewer recurrences than expected', worse: 'more recurrences than expected' },
  downtime_seconds: { better: 'less downtime than expected', worse: 'more downtime than expected' },
};

/**
 * One realised difference in words (screenshot check F3, controller ruling F3b, which replaces ruling 23.8 here). The
 * figure is the baseline's expected count (or downtime) scaled to the verification window by its days, against what
 * was observed, summed over the row's investigations (`realizedDifference`). The word carries the direction, so no
 * minus is shown: "0.01 fewer recurrences than expected" (two decimals, as the outcome card), "1 h 05 min more downtime
 * than expected" (a duration, never seconds), "As expected" at exactly zero; then "· 1 investigation".
 */
export function RealizedLine({ entry }: { entry: RealizedEntry }) {
  const { direction, magnitude } = directionOf(entry.difference);
  const cases = ` · ${plural(entry.cases, 'investigation', 'investigations')}`;
  if (direction === 'same') return <span>{`As expected${cases}`}</span>;
  const figure = entry.metric === 'downtime_seconds' ? <DurationText seconds={magnitude} /> : <NumberText value={magnitude} fractionDigits={QUANTITY_DIGITS} />;
  return (
    <span>
      {figure} {WORDS[entry.metric][direction]}
      {cases}
    </span>
  );
}
