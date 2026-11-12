import type { PlanView } from '@/api/v2/types/plans';
import { PageFootStrip } from '@/features/ux-kit/band';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { useCalendarPreference } from '@/lib/dates';
import { planFootSummary, planWindowText } from '../model/plan-facts';

export interface PlanSummaryProps {
  plan: PlanView;
  timezone: string;
}

/**
 * The plan dashboard's foot strip (page 9 ruling 20): the plan's window, basis and header target said once, and the
 * next step of the accounting work, "Next: Month close →". The plan itself is changed on its own page ("Plan ↗").
 */
export function PlanSummary({ plan, timezone }: PlanSummaryProps) {
  const pref = useCalendarPreference();
  const { decimal } = useNumberFormat();
  const version = plan.version;
  const window = planWindowText(version.validFrom, version.validTo, timezone, pref);
  return <PageFootStrip testId="plan-foot-strip" summary={planFootSummary(version, window, decimal)} next={{ to: '/month-close', label: 'Month close' }} />;
}
