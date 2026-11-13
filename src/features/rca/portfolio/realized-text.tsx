import type { RcaPortfolioRowView } from '@/api/v2/types/rca-portfolio';
import { plural } from '@/features/ux-kit/format/plural';
import { RealizedFigure } from '../components/realized-figure';

type RealizedEntry = RcaPortfolioRowView['realized'][number];

/**
 * One realised difference of a portfolio row (screenshot check F3, controller ruling F3b, which replaces ruling 23.8
 * here): the shared `RealizedFigure` words, summed over the row's investigations (`realizedDifference`), then
 * "· 1 investigation". "0.01 fewer recurrences than expected · 1 investigation"; "As expected · 2 investigations".
 */
export function RealizedLine({ entry }: { entry: RealizedEntry }) {
  return (
    <span>
      <RealizedFigure metric={entry.metric} difference={entry.difference} />
      {` · ${plural(entry.cases, 'investigation', 'investigations')}`}
    </span>
  );
}
