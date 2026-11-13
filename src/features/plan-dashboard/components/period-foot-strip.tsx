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
  /** the plan's name, version and window (`[from, to)`) */
  plan: { name: string; version: number; from: string; to: string };
  run: PeriodFootFacts['run'];
  section: PeriodSection;
  /** the period's address (`/plans/…/periods/…`) and its query, kept on the Next link */
  basePath: string;
  search: string;
  timezone: string;
}

/**
 * The period page's foot strip under every tab (page 10 ruling 12): the window, the plan and its version and the
 * calculation time once, then "Next: <the next tab> →" (after History & exports "Month close"); none for an operator.
 * A period outside its plan's window says so once, with the plan's dates (owner 10.10).
 */
export function PeriodFootStrip({ view, plan, run, section, basePath, search, timezone }: PeriodFootStripProps) {
  const pref = useCalendarPreference();
  const { state } = useLocation();
  const { canViewAnalysis } = useCapabilities();
  const step = nextSectionOf(section, canViewAnalysis);
  const next = step && { to: step.path.startsWith('/') ? step.path : `${basePath}/${step.path}${search}`, label: step.label, state };
  const bounds = planDateBounds(plan, timezone);
  const outsidePlan = isOutsidePlan(view, plan) ? formatShortDateRange(bounds.min, bounds.max, pref) : null;
  const summary = periodFootSummary({ utcStart: view.utcStart, utcEnd: view.utcEnd, planName: plan.name, planVersion: plan.version, run, outsidePlan }, timezone, pref);
  return <PageFootStrip testId="period-foot-strip" summary={summary} next={next ?? undefined} />;
}
