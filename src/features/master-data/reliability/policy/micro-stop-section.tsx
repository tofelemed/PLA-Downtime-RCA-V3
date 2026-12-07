import { useCodeList } from '@/api/v2/queries/codes-admin';
import { useMicroStopPolicy } from '@/api/v2/queries/reliability-policies';
import type { MicroStopPolicyView } from '@/api/v2/types/reliability';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import type { ReliabilityFormat } from '../shared/use-reliability-format';
import { MicroStopForm } from './micro-stop-form';
import { PolicySection } from './policy-section';
import { PolicySummary, type PolicySummaryRow } from './policy-summary';
import { microStopHelp } from './stop-policy-help';
import { tripReasonText } from './trip-reason-text';
import { usePolicyEditor } from './use-policy-editor';

/** "CODE · Name" per trip reason, one per line past three (page 51 ruling 19); "None" when empty. */
function TripReasons({ codes, names }: { codes: readonly string[]; names: (code: string) => string }) {
  if (codes.length === 0) return <>None</>;
  if (codes.length <= 3) return <>{codes.map(names).join(' · ')}</>;
  return (
    <ul className="space-y-0.5">
      {codes.map((code) => (
        <li key={code}>{names(code)}</li>
      ))}
    </ul>
  );
}

/** The version and its note are said once in the strip under the band (ruling 8), so the card keeps only its settings. */
function rowsOf(view: MicroStopPolicyView, format: ReliabilityFormat, names: (code: string) => string): PolicySummaryRow[] {
  const classes = Object.entries(view.microStopSecondsByAssetClass);
  return [
    { label: 'Threshold', value: format.duration(view.microStopSeconds) },
    { label: 'Per asset class', value: classes.length ? classes.map(([c, s]) => `${c}: ${format.duration(s)}`).join(' · ') : 'None (the threshold applies to every asset)' },
    { label: 'Trip reasons', value: <TripReasons codes={view.tripReasonCodes} names={names} /> },
  ];
}

/** SME D6: the micro-stop settings in force for the scope; "Propose new version" (manager approvers) opens the form in a side panel. */
export function MicroStopSection({ unitId, canWrite, format }: { unitId: string; canWrite: boolean; format: ReliabilityFormat }) {
  const policy = useMicroStopPolicy(unitId);
  const library = useCodeList('reason-codes', { includeRetired: true });
  const names = (code: string) => tripReasonText(code, library.items);
  const editor = usePolicyEditor('Micro-stop settings', unitId, format);
  const form = canWrite && policy.data ? <MicroStopForm key={`${unitId}-${policy.data.id}`} unitId={unitId} current={policy.data} saving={editor.saving} onCancel={() => editor.setOpen(false)} /> : null;
  return (
    <PolicySection title="Micro-stops and trips" help={microStopHelp()} editor={editor} form={form}>
      <DataState state={dataStateOf(policy)} error={policy.error} onRetry={() => void policy.refetch()}>
        {policy.data && <PolicySummary rows={rowsOf(policy.data, format, names)} testId="micro-stop-current" />}
      </DataState>
    </PolicySection>
  );
}
