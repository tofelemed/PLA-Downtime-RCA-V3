import { useState } from 'react';
import { useCodeList } from '@/api/v2/queries/codes-admin';
import { useMicroStopPolicy } from '@/api/v2/queries/reliability-policies';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import type { ReliabilityFormat } from '../shared/use-reliability-format';
import { MICRO_STOPS, MicroStopDialog } from './micro-stop-dialog';
import { microStopRows } from './micro-stop-rows';
import { PolicySection } from './policy-section';
import { PolicySummary } from './policy-summary';
import { microStopHelp } from './stop-policy-help';
import { tripReasonText } from './trip-reason-text';

/** SME D6: the micro-stop settings in force for the scope; "Propose" (manager approvers) opens the step dialog. */
export function MicroStopSection({ unitId, canWrite, format }: { unitId: string; canWrite: boolean; format: ReliabilityFormat }) {
  const policy = useMicroStopPolicy(unitId);
  const library = useCodeList('reason-codes', { includeRetired: true });
  const names = (code: string) => tripReasonText(code, library.items);
  const [open, setOpen] = useState(false);
  const view = policy.data;
  const dialog = open && canWrite && view ? <MicroStopDialog unitId={unitId} current={view} format={format} names={names} onClose={() => setOpen(false)} /> : null;
  const summary = view ? { seconds: view.microStopSeconds, classes: Object.entries(view.microStopSecondsByAssetClass), tripCodes: view.tripReasonCodes } : null;
  return (
    <PolicySection title={MICRO_STOPS} help={microStopHelp()} canWrite={canWrite} ready={Boolean(view)} onPropose={() => setOpen(true)} dialog={dialog}>
      <DataState state={dataStateOf(policy)} error={policy.error} onRetry={() => void policy.refetch()}>
        {summary && <PolicySummary rows={microStopRows(summary, format, names)} testId="micro-stop-current" />}
      </DataState>
    </PolicySection>
  );
}
