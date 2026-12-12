import { Link } from 'react-router-dom';
import { NoPlanLink } from '@/features/month-close/components/no-plan-notice';
import { LINK_CLASS } from '@/features/ux-kit/link-class';

/** The owner's no-plan wording (2026-10-19, QA P-0) for a whole list, said once above its table (page 6 ruling 10). */
const NO_PLAN_FOR_ALL = 'No approved plan covers these periods';

export interface PeriodCellProps {
  /** "18 Oct A · 06:00" (`periodLabel`) */
  label: string;
  /** the period's page: under its plan, or `/periods/:periodId` without one (owner, 8 Dec 2026) */
  href: string;
  /** no approved plan covers the period: the shared no-plan note under the link */
  noPlan: boolean;
  periodId: string;
  /** the link's test id (`overdue-link`, `period-list-link`) and the label's (`overdue-period`, `period-list-row`) */
  testIds: { link: string; label: string };
  /** the table says once that no row has a plan, so the row repeats nothing */
  quietNoPlan: boolean;
}

/**
 * The period cell of the reconciliation tables (page 6 ruling 9): the underlined period label is the link to its page,
 * so no "Open" column; without a plan the shared no-plan note stands under it unless the table already said it once for
 * every row.
 */
export function PeriodCell({ label, href, noPlan, periodId, testIds, quietNoPlan }: PeriodCellProps) {
  const text = (
    <span data-testid={testIds.label} data-period-id={periodId}>
      {label}
    </span>
  );
  const link = (
    <Link className={LINK_CLASS} to={href} data-testid={testIds.link} data-period-id={periodId}>
      {text}
    </Link>
  );
  if (!noPlan || quietNoPlan) return link;
  return (
    <span className="flex flex-col gap-0.5 whitespace-normal">
      {link}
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
