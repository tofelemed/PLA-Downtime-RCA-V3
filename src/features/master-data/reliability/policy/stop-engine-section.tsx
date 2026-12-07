import { useStopEnginePolicy } from '@/api/v2/queries/reliability-policies';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import type { ReliabilityFormat } from '../shared/use-reliability-format';
import { DerivedStopPreviewAction } from './derived-stop-preview-action';
import { PolicySection } from './policy-section';
import { StopEngineForm } from './stop-engine-form';
import { StopEngineSummary } from './stop-engine-summary';
import { stopEngineHelp } from './stop-policy-help';
import { usePolicyEditor } from './use-policy-editor';

export interface StopEngineSectionProps {
  unitId: string;
  canWrite: boolean;
  format: ReliabilityFormat;
}

/** The card's name on screen: how stops are detected, merged and grouped (UI review 51.2; "engine" is not shown). */
const TITLE = 'Stop detection';

/**
 * The stop detection settings in force for the scope (page 51 rulings 5, 11, 13): "Preview derived stops" before
 * "Propose new version" in the card head; the form opens in a side panel.
 */
export function StopEngineSection({ unitId, canWrite, format }: StopEngineSectionProps) {
  const policy = useStopEnginePolicy(unitId);
  const editor = usePolicyEditor(TITLE, unitId, format);
  const form = canWrite && policy.data ? <StopEngineForm key={policy.data.id} policy={policy.data} unitId={unitId} saving={editor.saving} onCancel={() => editor.setOpen(false)} /> : null;
  return (
    <PolicySection title={TITLE} help={stopEngineHelp()} editor={editor} form={form} actions={<DerivedStopPreviewAction unitId={unitId} timezone={format.timezone} />}>
      <DataState state={dataStateOf(policy)} error={policy.error} onRetry={() => void policy.refetch()}>
        {policy.data && <StopEngineSummary policy={policy.data} format={format} />}
      </DataState>
    </PolicySection>
  );
}
