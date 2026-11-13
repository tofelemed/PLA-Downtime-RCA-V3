import type { DayStatementView } from '@/api/v2/types/loss-statement';
import { CardHelp } from '@/features/ux-kit/card-help';
import { plural } from '@/features/ux-kit/format/plural';
import { useStatementHelp } from '../hooks/use-statement-help';
import { LossAccountingStatement, StatementMarker } from '../components/loss-accounting-statement';

const TITLE = 'Day accounting';

export interface DayStatementProps {
  accounting: DayStatementView | undefined;
  /**
   * opt-in (UI review 10.6): a closed disclosure "Day accounting" with its marker — on a day-grain period the day is
   * this period, so its statement repeats Reconciliation; the help stays inside (D11)
   */
  collapsed?: boolean;
}

/** The folded day statement: the summary names it with its marker, the help and the table inside. */
function FoldedStatement({ statement }: { statement: NonNullable<DayStatementView['statement']> }) {
  const help = useStatementHelp(statement);
  return (
    <details className="space-y-2">
      {/* the summary keeps its list-item display, so its disclosure triangle shows as on "Raw calculation" */}
      <summary className="cursor-pointer text-sm font-medium">
        <span className="inline-flex flex-wrap items-center gap-2 align-middle">
          {TITLE}
          <StatementMarker statement={statement} />
        </span>
      </summary>
      <div className="space-y-1">
        <div className="flex justify-end">{help && <CardHelp cardTitle={TITLE} content={help} />}</div>
        <LossAccountingStatement statement={statement} title={TITLE} captionInHead testId="day-statement" />
      </div>
    </details>
  );
}

/**
 * The day's loss accounting statement (Task 13): the server's sum of the day's periods (approved revision
 * when one exists, else the open draft, marked provisional) and how many periods it does not hold yet.
 */
export function DayStatement({ accounting, collapsed = false }: DayStatementProps) {
  if (!accounting) return null;
  const left = accounting.incomplete;
  const note = left > 0 ? <p className="text-xs text-muted-foreground" data-testid="day-statement-incomplete">{`${plural(left, 'period', 'periods')} of this day ${left === 1 ? 'is' : 'are'} not in the statement yet (no calculation, target or actuals).`}</p> : null;
  if (!accounting.statement) return note;
  return (
    <div className="space-y-1">
      {collapsed ? <FoldedStatement statement={accounting.statement} /> : <LossAccountingStatement statement={accounting.statement} title={TITLE} testId="day-statement" />}
      {note}
    </div>
  );
}
