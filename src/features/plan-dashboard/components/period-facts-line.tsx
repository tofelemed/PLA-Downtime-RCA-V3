import type { ReconciliationView } from '@/api/v2/types/reconciliation';
import { formatShortDateRange, useCalendarPreference } from '@/lib/dates';
import { periodFactsText, type PeriodFacts } from '../model/period-facts';
import { planDateBounds } from '../model/period-grid-params';
import { isOutsidePlan } from '../model/period-options';

export interface PeriodFactsLineProps {
  view: Pick<ReconciliationView, 'utcStart' | 'utcEnd'>;
  /** the plan's name, version and window (`[from, to)`); null for a period without a plan (no plan, no window note) */
  plan: { name: string; version: number; from: string; to: string } | null;
  run: PeriodFacts['run'];
  timezone: string;
}

/** The plan's dates while the period lies outside its window (owner 10.10); null inside it or without a plan. */
function outsidePlanText(view: PeriodFactsLineProps['view'], plan: PeriodFactsLineProps['plan'], timezone: string, pref: ReturnType<typeof useCalendarPreference>): string | null {
  if (!plan || !isOutsidePlan(view, plan)) return null;
  const bounds = planDateBounds(plan, timezone);
  return formatShortDateRange(bounds.min, bounds.max, pref);
}

/**
 * The period page's facts under its notes, on every tab (page 10 ruling 12): the window, the plan and its version and
 * the calculation time once. A period outside its plan's window says so once, with the plan's dates (owner 10.10); a
 * period without a plan names no plan (its notice at the top of the page says where the target comes from, owner 8 Dec
 * 2026).
 */
export function PeriodFactsLine({ view, plan, run, timezone }: PeriodFactsLineProps) {
  const pref = useCalendarPreference();
  const outsidePlan = outsidePlanText(view, plan, timezone, pref);
  const text = periodFactsText({ utcStart: view.utcStart, utcEnd: view.utcEnd, planName: plan?.name ?? null, planVersion: plan?.version ?? null, run, outsidePlan }, timezone, pref);
  return (
    <p className="text-sm text-muted-foreground" data-testid="period-facts">
      {text}
    </p>
  );
}
