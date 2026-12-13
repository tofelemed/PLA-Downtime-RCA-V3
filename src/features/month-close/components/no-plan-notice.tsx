import { Link } from 'react-router-dom';
import type { MonthCloseView, UncoveredDayView } from '@/api/v2/types/month-close';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { Section } from '@/features/ux-kit/page-layout/section';
import { formatShortDate, useCalendarPreference, type CalendarPreference } from '@/lib/dates';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { CardLink } from '@/features/pla-analytics/dashboard/card-link';
import { uncoveredHelp } from '../model/close-list-help';
import { LINK_CLASS } from '@/features/ux-kit/link-class';

/** Owner decision 2026-10-19 (QA P-0): the words and the way out for a period no approved plan covers. */
export const NO_PLAN_TEXT = 'No approved plan covers this period';

/**
 * The same words where the figures count a period as the month close does (owner D31, fix round 9): covered by an
 * approved plan or, on a unit that declares its losses, a declared run. Said by the Downtime note, Bad actors and the
 * OEE report rows (PLA › OEE, Reports), the figures that read the month close's coverage rule.
 */
export const NO_COVER_TEXT = 'No approved plan or declared target covers this period';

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
          <Link to="/planning" className={LINK_CLASS} onClick={(event) => event.stopPropagation()}>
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

/** "Plans ↗" in a card head, the shared card link (page 39 ruling 7), for those who can open Plans. */
function PlansHeadLink() {
  const { canViewAnalysis } = useCapabilities();
  return canViewAnalysis ? <CardLink to="/planning" label="Plans" /> : null;
}

/** The Days card that lists what the close leaves out (UI review 37.1: both covers, D21). */
export const UNCOVERED_DAYS_TITLE = 'Days without a plan or target';

/**
 * "Days without a plan or target" (page 37 ruling 10, UI review 37.1), on the Days tab only: the month's production
 * days whose periods no approved plan or declared target covers. Never a prerequisite: they are left out of every count
 * of the month close until a plan or a target covers them (owner decision 2026-10-19, D21; Overview names them). The
 * card grows with its rows, 20 to a page, never a box that scrolls inside it (UI review 37.11).
 */
export function UncoveredDays({ view }: { view: MonthCloseView }) {
  const pref = useCalendarPreference();
  const count = view.prerequisites.uncoveredDayCount ?? 0;
  const days = view.prerequisites.uncoveredDays ?? [];
  if (count === 0) return null;
  return (
    <Section framed id="uncovered-days" title={UNCOVERED_DAYS_TITLE} actions={<PlansHeadLink />} help={uncoveredHelp()} attributes={{ 'data-testid': 'uncovered-days' }}>
      {days.length > 0 && <DataTable caption={UNCOVERED_DAYS_TITLE} columns={columns(pref)} rows={days} getRowKey={(d) => `${d.unitId}-${d.localDate}`} density="compact" />}
    </Section>
  );
}
