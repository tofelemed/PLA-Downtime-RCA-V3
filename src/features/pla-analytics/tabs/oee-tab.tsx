import { useOeeReport } from '@/api/v2/queries/reports';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { ReadingsNote } from '../components/readings-note';
import { SnapshotStatus } from '../components/snapshot-status';
import { oeeQuery, type AnalyticsScope } from '../model/analytics-scope';
import { OeePolicyCard } from './oee-policy-card';

/**
 * OEE (KPI03 / KPI04, D04): OEE on scheduled time and the labelled Reconciled PLA OEE on the capacity ledger, side by
 * side and never mixed (page 5 ruling 1). Both read the same periods, so the incomplete note is said once above the
 * cards — from the OEE response, the reconciled one when that has none (ruling 3); each card keeps its own help and
 * Provisional badge. Units that declare their losses show OEE from their declared production, said once (owner 2026-12-12).
 */
export function OeeTab({ scope }: { scope: AnalyticsScope }) {
  const env = useEventHubEnv();
  const operational = useOeeReport(oeeQuery(scope, 'unit', 'operational'), env.timezone);
  const reconciled = useOeeReport(oeeQuery(scope, 'unit', 'reconciled'), env.timezone);
  return (
    <div className="space-y-4">
      <SnapshotStatus response={operational.data ?? reconciled.data} approvedOnly={scope.approvedOnly} />
      <ReadingsNote report={operational.data?.data} />
      <div className="grid gap-4 xl:grid-cols-2">
        <OeePolicyCard scope={scope} policy="operational" query={operational} />
        <OeePolicyCard scope={scope} policy="reconciled" query={reconciled} />
      </div>
    </div>
  );
}
