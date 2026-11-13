import type { RcaPortfolioRowView } from '@/api/v2/types/rca-portfolio';
import { DurationText } from '@/features/ux-kit/duration-text';
import { plural } from '@/features/ux-kit/format/plural';
import { Quantity } from '@/features/ux-kit/quantity';

type RealizedEntry = RcaPortfolioRowView['realized'][number];

/** The server's sign kept as a typographic minus, and the magnitude as sent (text only, no arithmetic). */
function signed(difference: string): { sign: string; magnitude: string } {
  const text = difference.trim();
  return text.startsWith('-') ? { sign: '−', magnitude: text.slice(1) } : { sign: '', magnitude: text };
}

/**
 * One realised difference in words (ruling 23.8): recurrences with two decimals ("3.00 recurrences"), downtime as a
 * duration ("−1 h 05 min downtime", never seconds), the sign as sent and never dropped, then "· 1 investigation".
 */
export function RealizedLine({ entry }: { entry: RealizedEntry }) {
  const { sign, magnitude } = signed(entry.difference);
  const figure =
    entry.metric === 'downtime_seconds' ? (
      <>
        <DurationText seconds={magnitude} /> downtime
      </>
    ) : (
      <Quantity value={magnitude} uom={entry.metric} />
    );
  return (
    <span>
      {sign}
      {figure}
      {` · ${plural(entry.cases, 'investigation', 'investigations')}`}
    </span>
  );
}
