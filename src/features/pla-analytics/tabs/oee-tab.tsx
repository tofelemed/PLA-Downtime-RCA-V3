import { useOeeReport } from '@/api/v2/queries/reports';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { oeeQuery, type AnalyticsScope } from '../model/analytics-scope';
import { OeePolicyCard } from './oee-policy-card';

/**
 * OEE (KPI03 / KPI04, D04): OEE on scheduled time and the labelled Reconciled PLA OEE on the capacity ledger, side by
 * side and never mixed (page 5 ruling 1). Each card carries its own notices — incomplete totals among them — as one "!"
 * and its own Provisional badge; no text rows above the cards (owner 13 Dec 2026, round 3).
 */
export function OeeTab({ scope }: { scope: AnalyticsScope }) {
  const env = useEventHubEnv();
  const operational = useOeeReport(oeeQuery(scope, 'unit', 'operational'), env.timezone);
  const reconciled = useOeeReport(oeeQuery(scope, 'unit', 'reconciled'), env.timezone);
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <OeePolicyCard scope={scope} policy="operational" query={operational} />
      <OeePolicyCard scope={scope} policy="reconciled" query={reconciled} />
    </div>
  );
}
