import type { StopEnginePolicy } from '@/api/v2/types/stop-policy';
import type { ReliabilityFormat } from '../shared/use-reliability-format';
import { PolicySummary } from './policy-summary';
import { stopEngineRows } from './stop-engine-model';

/** The stop-engine settings in force for the scope, read-only (the version is said once, in the Policy version card). */
export function StopEngineSummary({ policy, format }: { policy: StopEnginePolicy; format: ReliabilityFormat }) {
  return <PolicySummary rows={stopEngineRows(policy, format)} testId="stop-engine-current" />;
}
