import { formatShortDateTime, type CalendarDisplayOptions } from '@/lib/dates';
import { planWindowText } from './plan-facts';

/** What the period page says once under its notes (page 10 ruling 12): the window, the plan and the calculation. */
export interface PeriodFacts {
  utcStart: string;
  utcEnd: string;
  /** null for a period without a plan (`/periods/:periodId`): the page's notice says where its target comes from */
  planName: string | null;
  planVersion: number | null;
  run: { startedAt: string; completedAt: string | null } | null;
  /** the plan's dates ("17 – 18 Oct 2026") while the period lies outside its window, said once (owner 10.10); else null */
  outsidePlan?: string | null;
}

/**
 * "29 Oct 2026 00:00 – 30 Oct 2026 00:00 · plan Extruder1 HD5502 — 17 Oct 2026, version 1 · calculated 29 Oct 10:33"
 * on the plant clock and calendar; "not calculated yet" without a run; "outside the plan’s window (17 – 18 Oct 2026)"
 * after the plan when the period lies outside it. A period without a plan names none: "<window> · calculated …".
 */
export function periodFactsText(facts: PeriodFacts, timeZone: string, pref: CalendarDisplayOptions): string {
  const window = planWindowText(facts.utcStart, facts.utcEnd, timeZone, pref);
  const run = facts.run ? `calculated ${formatShortDateTime(facts.run.completedAt ?? facts.run.startedAt, { timeZone, ...pref })}` : 'not calculated yet';
  if (facts.planName === null) return `${window} · ${run}`;
  const outside = facts.outsidePlan ? ` · outside the plan’s window (${facts.outsidePlan})` : '';
  return `${window} · plan ${facts.planName}, version ${facts.planVersion}${outside} · ${run}`;
}
