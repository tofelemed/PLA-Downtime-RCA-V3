import { useLocation } from 'react-router-dom';
import type { ReconciliationView } from '@/api/v2/types/reconciliation';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { PageFootStrip } from '@/features/ux-kit/band';
import { formatShortDateRange, useCalendarPreference } from '@/lib/dates';
import { nextSectionOf, periodFootSummary, type PeriodFootFacts } from '../model/period-foot';
import { planDateBounds } from '../model/period-grid-params';
import type { PeriodSection } from '../model/period-navigation';
import { isOutsidePlan } from '../model/period-options';

export interface PeriodFootStripProps {
  view: Pick<ReconciliationView, 'utcStart' | 'utcEnd'>;
  /** the plan's name, version and window (`[from, to)`); null for a period without a plan (no plan, no window note) */
  plan: { name: string; version: number; from: string; to: string } | null;
  run: PeriodFootFacts['run'];
  section: PeriodSection;
  /** the period's address (`/plans/…/periods/…`) and its query, kept on the Next link */
  basePath: string;
  search: string;
  timezone: string;
}

/** The plan's dates while the period lies outside its window (owner 10.10); null inside it or without a plan. */
function outsidePlanText(view: PeriodFootStripProps['view'], plan: PeriodFootStripProps['plan'], timezone: string, pref: ReturnType<typeof useCalendarPreference>): string | null {
  if (!plan || !isOutsidePlan(view, plan)) return null;
  const bounds = planDateBounds(plan, timezone);
  return formatShortDateRange(bounds.min, bounds.max, pref);
}

/**
 * The period page's foot strip under every tab (page 10 ruling 12): the window, the plan and its version and the
 * calculation time once, then "Next: <the next tab> →" (after History & exports "Month close"); none for an operator.
 * A period outside its plan's window says so once, with the plan's dates (owner 10.10); a period without a plan names
 * no plan (its notice at the top of the page says where the target comes from, owner 8 Dec 2026).
 */
export function PeriodFootStrip({ view, plan, run, section, basePath, search, timezone }: PeriodFootStripProps) {
  const pref = useCalendarPreference();
  const { state } = useLocation();
  const { canViewAnalysis } = useCapabilities();
  const step = nextSectionOf(section, canViewAnalysis);
  const next = step && { to: step.path.startsWith('/') ? step.path : `${basePath}/${step.path}${search}`, label: step.label, state };
  const outsidePlan = outsidePlanText(view, plan, timezone, pref);
  const summary = periodFootSummary({ utcStart: view.utcStart, utcEnd: view.utcEnd, planName: plan?.name ?? null, planVersion: plan?.version ?? null, run, outsidePlan }, timezone, pref);
  return <PageFootStrip testId="period-foot-strip" summary={summary} next={next ?? undefined} />;
}
