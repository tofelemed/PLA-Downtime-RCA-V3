import type { LossStatementPage } from '@/api/v2/queries/loss-statement';
import { plural } from '@/features/ux-kit/format/plural';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { ScopePlantTotalGlyph } from '../components/scope-plant-total-note';
import { isMixedUnits } from '../model/statement-day';

/**
 * The statement's "!" glyphs (owner P01 D4) after the card title, one hover line each: periods left out of the total,
 * units of measure that cannot be added, and the plant-total units note. Nothing when the total is whole.
 */
export function StatementNotes({ first }: { first: LossStatementPage }) {
  const { incomplete } = first.data;
  return (
    <>
      {incomplete !== null && incomplete > 0 && (
        <WarnGlyph
          text={`Incomplete: ${plural(incomplete, 'period', 'periods')} not in the total (no approved revision in this selection, or no calculation, target or actuals yet).`}
          testId="statement-incomplete"
        />
      )}
      {isMixedUnits(first) && <WarnGlyph text="No total: the selected units report in different units of measure." testId="statement-mixed-units" />}
      <ScopePlantTotalGlyph plantTotal={first.data.total?.plantTotal} />
    </>
  );
}
