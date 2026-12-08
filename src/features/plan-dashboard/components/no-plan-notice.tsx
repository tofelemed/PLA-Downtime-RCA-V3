import { useProductionPeriod } from '@/api/v2/queries/production-periods';
import type { DeclaredTargetView } from '@/api/v2/types/periods';
import { Quantity } from '@/features/ux-kit/quantity';
import { formatShortDateTime, useCalendarPreference } from '@/lib/dates';
import { StatusIcon } from '@/lib/icons';

/** The design system's info note (start-edge bar, info glyph): a fact, not a warning. */
const INFO_NOTE = 'flex items-start gap-2 rounded-md border-l-[3px] border-status-info-fg bg-status-info-bg px-3 py-2 text-sm text-status-info-fg';

/** The declared target in words: the figure, its unit and the source's instant on the plant clock and calendar. */
function DeclaredTarget({ target, timezone }: { target: DeclaredTargetView; timezone: string }) {
  const pref = useCalendarPreference();
  const at = formatShortDateTime(target.sourceTime, { timeZone: timezone, ...pref });
  if (target.value === null) return <> The source declared no planned figure for it ({at}, plant time).</>;
  return (
    <>
      {' '}Target <Quantity value={target.value} uom={target.uom} /> declared by the source on {at} (plant time).
    </>
  );
}

/**
 * On a period without a plan (`/periods/:periodId`, owner 8 Dec 2026): one info note at the top of the page in place of
 * the foot strip's "outside the plan's window". Its facts are the server's: the period has no plan (`planId` null) and,
 * when its run takes the target from the OT feed, the declared figure, unit and source time (`declaredTarget`). Nothing
 * for a period with a plan or while the period loads.
 */
export function NoPlanNotice({ periodId, timezone }: { periodId: string; timezone: string }) {
  const detail = useProductionPeriod(periodId).data?.data;
  if (!detail || detail.planId !== null) return null;
  const target = detail.declaredTarget ?? null;
  return (
    <p role="note" className={INFO_NOTE} data-testid="no-plan-notice">
      <StatusIcon.info aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
      <span>
        {target ? `Planned figure from the OT feed — this ${target.grain === 'day' ? 'day' : 'shift'} has no production plan.` : 'This period has no production plan.'}
        {target && <DeclaredTarget target={target} timezone={timezone} />}
      </span>
    </p>
  );
}
