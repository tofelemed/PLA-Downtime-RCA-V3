import { Link } from 'react-router-dom';
import type { MonthCloseView, UncoveredDayView } from '@/api/v2/types/month-close';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { Section } from '@/features/ux-kit/page-layout/section';
import { formatShortDate, useCalendarPreference, type CalendarPreference } from '@/lib/dates';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { uncoveredHelp } from '../model/close-list-help';

/** Owner decision 2026-10-19 (QA P-0): the words and the way out for a period no approved plan covers. */
export const NO_PLAN_TEXT = 'No approved plan covers this period';

/**
 * UI review 36.1 / 37.2: a My work or month close row opens its period under the plan the server names (its plan
 * version's, else its unit's plan, so a declared period opens too); without one, the unit has no plan at all. The row
 * is still counted, by an approved plan or a declared target, so it never says an approved plan is missing.
 */
export const NO_UNIT_PLAN_TEXT = 'This unit has no plan to open the period from';

export interface NoPlanLinkProps {
  text?: string;
  /** opt-in: take the surrounding text's size and colour (inside a warning note, page 13 ruling 11) */
  inheritTone?: boolean;
}

/** "No approved plan covers this period" with a link to Plans for those who can open it. */
export function NoPlanLink({ text = NO_PLAN_TEXT, inheritTone = false }: NoPlanLinkProps) {
  const { canViewAnalysis } = useCapabilities();
  return (
    <span className={inheritTone ? undefined : 'text-sm text-muted-foreground'} data-testid="no-plan">
      {text}
      {canViewAnalysis && (
        <>
          {text && ' · '}
          <Link to="/planning" className="underline underline-offset-2" onClick={(event) => event.stopPropagation()}>
            Plans
            <ExitGlyph />
          </Link>
        </>
      )}
    </span>
  );
}

function columns(pref: CalendarPreference): DataTableColumn<UncoveredDayView>[] {
  return [
    { id: 'date', header: 'Date', cell: (d) => formatShortDate(d.localDate, pref, false), nowrap: true },
    { id: 'unit', header: 'Unit', cell: (d) => <span className="break-words">{d.unitName ?? 'Unit'}</span> },
    { id: 'shifts', header: 'Shifts', align: 'right', cell: (d) => d.shifts },
  ];
}

/**
 * "Days without an approved plan" (page 37 ruling 10), on the Days tab only: the month's production days whose periods
 * no approved plan (or, on a declared unit, no declared target) covers. Never a prerequisite: they are left out of
 * every count of the month close until a plan covers them (owner decision 2026-10-19; Overview names them).
 */
export function UncoveredDays({ view }: { view: MonthCloseView }) {
  const pref = useCalendarPreference();
  const count = view.prerequisites.uncoveredDayCount ?? 0;
  const days = view.prerequisites.uncoveredDays ?? [];
  if (count === 0) return null;
  return (
    <Section framed id="uncovered-days" title="Days without an approved plan" actions={<NoPlanLink text="" />} help={uncoveredHelp()} attributes={{ 'data-testid': 'uncovered-days' }}>
      {days.length > 0 && (
        <DataTable caption="Days without an approved plan" columns={columns(pref)} rows={days} getRowKey={(d) => `${d.unitId}-${d.localDate}`} pager="none" maxHeight="30rem" />
      )}
    </Section>
  );
}
