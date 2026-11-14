import type { StopEnginePolicy } from '@/api/v2/types/stop-policy';
import type { ReliabilityFormat } from '../shared/use-reliability-format';
import { PolicySummary, type PolicySummaryRow } from './policy-summary';

const yesNo = (value: boolean) => (value ? 'Yes' : 'No');

/** The version and its note are said once in the strip under the band (page 51 ruling 8). */
function rowsOf(policy: StopEnginePolicy, format: ReliabilityFormat): PolicySummaryRow[] {
  return [
    { label: 'Derive stops from unit state', value: yesNo(policy.deriveFromState) },
    { label: 'Stop debounce', value: format.duration(policy.debounceSeconds) },
    { label: 'Restart confirmation', value: format.duration(policy.restartConfirmSeconds) },
    { label: 'Duplicate merge tolerance', value: format.duration(policy.duplicateToleranceSeconds) },
    { label: 'Merge duplicates automatically', value: yesNo(policy.autoMergeDuplicates) },
    { label: 'Incident grouping window', value: format.duration(policy.incidentWindowSeconds) },
  ];
}

/** The stop-engine settings in force for the scope, read-only. */
export function StopEngineSummary({ policy, format }: { policy: StopEnginePolicy; format: ReliabilityFormat }) {
  return <PolicySummary rows={rowsOf(policy, format)} testId="stop-engine-current" />;
}
