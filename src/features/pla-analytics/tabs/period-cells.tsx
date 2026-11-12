import { Link } from 'react-router-dom';
import { NoPlanLink } from '@/features/month-close/components/no-plan-notice';

/** The owner's no-plan wording (2026-10-19, QA P-0) for a whole list, said once above its table (page 6 ruling 10). */
const NO_PLAN_FOR_ALL = 'No approved plan covers these periods';

export interface PeriodCellProps {
  /** "18 Oct A · 06:00" (`periodLabel`) */
  label: string;
  /** the period's page, or null when no approved plan covers it */
  href: string | null;
  periodId: string;
  /** the link's test id (`overdue-link`, `period-list-link`) and the label's (`overdue-period`, `period-list-row`) */
  testIds: { link: string; label: string };
  /** the table says once that no row has a plan, so the row repeats nothing */
  quietNoPlan: boolean;
}

/**
 * The period cell of the reconciliation tables (page 6 ruling 9): the underlined period label is the link to its page,
 * so no "Open" column; without a plan the label is plain text, with the shared no-plan note under it unless the table
 * already said it once for every row.
 */
export function PeriodCell({ label, href, periodId, testIds, quietNoPlan }: PeriodCellProps) {
  const text = (
    <span data-testid={testIds.label} data-period-id={periodId}>
      {label}
    </span>
  );
  if (href) {
    return (
      <Link className="underline underline-offset-2" to={href} data-testid={testIds.link} data-period-id={periodId}>
        {text}
      </Link>
    );
  }
  if (quietNoPlan) return text;
  return (
    <span className="flex flex-col gap-0.5 whitespace-normal">
      {text}
      <NoPlanLink />
    </span>
  );
}

/** "No approved plan covers these periods · Plans ↗" once above a table whose rows all lack a plan ("Plans ↗" by `canViewAnalysis`). */
export function NoPlanLine() {
  return (
    <p>
      <NoPlanLink text={NO_PLAN_FOR_ALL} />
    </p>
  );
}

/** A unit name on one line, cut with the full name in its title, so the figures keep their room on a phone (UI review 6.2). */
export function UnitCell({ name }: { name: string }) {
  return (
    <span className="block max-w-[10rem] truncate" title={name}>
      {name}
    </span>
  );
}
