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
 * One realised difference in words (ruling 23.8; screenshot check F3). The figure is the baseline scaled to the
 * verification window minus what was observed, summed over the row's investigations (`realizedDifference`), so it is
 * named against what was expected: "0.01 recurrences fewer than expected" (two decimals, as the outcome card; a short
 * window gives fractions), "−1 h 05 min less downtime than expected" (a duration, never seconds). The sign is the
 * server's and never dropped (a minus means more than expected); then "· 1 investigation".
 */
export function RealizedLine({ entry }: { entry: RealizedEntry }) {
  const { sign, magnitude } = signed(entry.difference);
  const figure =
    entry.metric === 'downtime_seconds' ? (
      <>
        <DurationText seconds={magnitude} /> less downtime than expected
      </>
    ) : (
      <>
        <Quantity value={magnitude} uom="recurrences" /> fewer than expected
      </>
    );
  return (
    <span>
      {sign}
      {figure}
      {` · ${plural(entry.cases, 'investigation', 'investigations')}`}
    </span>
  );
}
