import { Fragment, type ReactNode } from 'react';
import type { AnalyticsResponse } from '@/api/v2/types/envelopes';
import type { CalendarBasisView, DataCoverageView, KpiAggregateView } from '@/api/v2/types/reports';
import { NO_COVER_TEXT, NoPlanLink } from '@/features/month-close/components/no-plan-notice';
import { isIncomplete, snapshotNoteText } from '@/features/pla-analytics/model/snapshot-basis';
import { plural } from '@/features/ux-kit/format/plural';
import { WarningNote } from '@/features/ux-kit/report-look';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { formatRatio, hasUnknownStateTime, hasUnknownTime } from '../model/kpi-display';

export interface SummaryNoteProps {
  response: AnalyticsResponse<{ calculationRunIds: string[] }> | undefined;
  /** the summary figures: their unclassified stop time adds a clause (the Overview) */
  summary?: readonly KpiAggregateView[];
  coverage: DataCoverageView | undefined;
  calendar?: CalendarBasisView;
  approvedOnly: boolean;
  /**
   * opt-in (page 17 ruling 7): the caller's own calendar clause, or null for none; left out, the clause follows `calendar`
   * ("… on calendar basis below", the Overview)
   */
  calendarClause?: string | null;
  /**
   * opt-in: clauses that do not qualify the card's figures (the previous-period comparison leaves out the calendar
   * basis, which is the Overview's, and the unclassified stop time, its figures not being split by class; page 16 ruling 8)
   */
  omit?: readonly OmittedClause[];
}

/** The clauses a card may leave out of the note. */
export type OmittedClause = 'calendar' | 'unclassified';

interface Clause {
  key: string;
  content: ReactNode;
}

type Format = ReturnType<typeof useNumberFormat>;

/** The coverage facts when periods lack a calculation: "98 % of periods calculated (1 period not calculated yet)". */
function coverageClause({ response, approvedOnly }: SummaryNoteProps, format: Format): Clause | null {
  if (!isIncomplete(response)) return null;
  const facts = snapshotNoteText(response, { approvedOnly, digits: format.digits })?.replace(/\.$/, '');
  return facts ? { key: 'coverage', content: facts } : null;
}

function calendarClause({ calendar, calendarClause: own, omit }: SummaryNoteProps): Clause | null {
  if (omit?.includes('calendar')) return null;
  if (own !== undefined) return own ? { key: 'calendar', content: own } : null;
  if (!calendar || calendar.omitted || calendar.units.length === 0) return null;
  return { key: 'calendar', content: 'units and days without a plan or calendar are on calendar basis below' };
}

function noPlanClause({ coverage }: SummaryNoteProps, format: Format): Clause | null {
  if (!coverage || coverage.periodsWithoutPlan === 0) return null;
  const periods = plural(coverage.periodsWithoutPlan, 'period', 'periods', format.number);
  return { key: 'no-plan', content: <span data-testid="data-coverage-no-plan">{periods} in this window: <NoPlanLink inheritTone text={NO_COVER_TEXT} /></span> };
}

function stateClause({ coverage }: SummaryNoteProps, format: Format): Clause | null {
  if (!hasUnknownStateTime(coverage)) return null;
  return { key: 'state', content: <span data-testid="data-coverage">data covers {formatRatio(coverage?.ratio, 0, format.digits)} of the window</span> };
}

function classClause({ summary, omit }: SummaryNoteProps): Clause | null {
  if (omit?.includes('unclassified') || !hasUnknownTime(summary)) return null;
  return { key: 'class', content: <span data-testid="unknown-lower-bound">some stop time is not classed planned or unplanned yet</span> };
}

/** The note's clauses in order, each only when it applies (page 13 ruling 11). */
function useClauses(props: SummaryNoteProps): Clause[] {
  const format = useNumberFormat();
  const clauses = [coverageClause(props, format), calendarClause(props), noPlanClause(props, format), stateClause(props, format), classClause(props)];
  return clauses.filter((clause): clause is Clause => clause !== null);
}

/**
 * The Downtime summary's one warning note (page 13 ruling 11, owner text rule: one note instead of several panels):
 * "Totals are incomplete:" and its clauses joined by "; " — the coverage, the calendar basis below, the periods no
 * approved plan or declared target covers (the month close's rule, owner D31), the state data coverage and the
 * unclassified stop time. Nothing when no clause applies. The
 * Reliability card states its coverage facts in the same note, with its own calendar clause (page 17 ruling 7).
 */
export function SummaryNote(props: SummaryNoteProps) {
  const clauses = useClauses(props);
  if (clauses.length === 0) return null;
  return (
    <WarningNote lead="Totals are incomplete:" testId="snapshot-incomplete">
      {clauses.map((clause, i) => (
        <Fragment key={clause.key}>
          {i > 0 && '; '}
          {clause.content}
        </Fragment>
      ))}
      .
    </WarningNote>
  );
}
