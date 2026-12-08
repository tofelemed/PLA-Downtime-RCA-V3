import { useReconciliation } from '@/api/v2/queries/period-overview';
import { useProductionPeriod } from '@/api/v2/queries/production-periods';
import type { DeclaredTargetView } from '@/api/v2/types/reconciliation';
import { Quantity } from '@/features/ux-kit/quantity';
import { formatShortDateTime, useCalendarPreference } from '@/lib/dates';
import { StatusIcon } from '@/lib/icons';
import { usePeriodSelection } from '../hooks/use-period-selection';

/** The design system's info note (start-edge bar, info glyph): a fact, not a warning. */
const INFO_NOTE = 'flex items-start gap-2 rounded-md border-l-[3px] border-status-info-fg bg-status-info-bg px-3 py-2 text-sm text-status-info-fg';

const NO_PLAN = 'This period has no production plan.';

/** The figure the shown revision used, its unit and the source's instant on the plant clock and calendar. */
function UsedTarget({ target, timezone }: { target: DeclaredTargetView; timezone: string }) {
  const pref = useCalendarPreference();
  if (target.value === null) return <>{NO_PLAN} The OT feed declared no planned figure for it.</>;
  const at = target.sourceTime ? formatShortDateTime(target.sourceTime, { timeZone: timezone, ...pref }) : null;
  return (
    <>
      Planned figure from the OT feed — this {target.grain === 'day' ? 'day' : 'shift'} has no production plan. Target{' '}
      <Quantity value={target.value} uom={target.uom} /> declared by the source{at ? ` on ${at} (plant time)` : ''}.
    </>
  );
}

/** The feed's figure now, when it differs from the one the shown revision used: stated, never swapped in. */
function LiveTarget({ live }: { live: NonNullable<DeclaredTargetView['live']> }) {
  return (
    <span className="block" data-testid="no-plan-notice-live">
      {live.value === null ? 'OT now declares no planned figure' : <>OT has since declared <Quantity value={live.value} uom={live.uom} /></>} — recalculate to apply.
    </span>
  );
}

/**
 * On a period without a plan (`/periods/:periodId`, owner 8 Dec 2026): one info note at the top of the page in place of
 * the foot strip's "outside the plan's window". Its facts are the server's: the period has no plan (`planId` null) and,
 * when the shown revision's run took its target from the OT feed, the figure that run used (`declaredTarget` of the
 * reconciliation on the page's `?view=`), so the note and the statement agree; a newer OT figure is a second line.
 */
export function NoPlanNotice({ periodId, timezone }: { periodId: string; timezone: string }) {
  const { view } = usePeriodSelection();
  const detail = useProductionPeriod(periodId).data?.data;
  const target = useReconciliation(periodId, view).data?.declaredTarget ?? null;
  if (!detail || detail.planId !== null) return null;
  return (
    <p role="note" className={INFO_NOTE} data-testid="no-plan-notice">
      <StatusIcon.info aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
      <span>
        {target ? <UsedTarget target={target} timezone={timezone} /> : NO_PLAN}
        {target?.live && <LiveTarget live={target.live} />}
      </span>
    </p>
  );
}
