import { useState } from 'react';
import { useStopEnginePolicy } from '@/api/v2/queries/reliability-policies';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import type { ReliabilityFormat } from '../shared/use-reliability-format';
import { DerivedStopPreviewAction } from './derived-stop-preview-action';
import { PolicySection } from './policy-section';
import { STOP_DETECTION, StopEngineDialog } from './stop-engine-dialog';
import { StopEngineSummary } from './stop-engine-summary';
import { stopEngineHelp } from './stop-policy-help';

export interface StopEngineSectionProps {
  unitId: string;
  canWrite: boolean;
  format: ReliabilityFormat;
}

/**
 * The stop detection settings in force for the scope (page 51 rulings 5, 11, 13): "Preview derived stops" before
 * "Propose" at the end of the card head; the new version opens as a step dialog.
 */
export function StopEngineSection({ unitId, canWrite, format }: StopEngineSectionProps) {
  const policy = useStopEnginePolicy(unitId);
  const [open, setOpen] = useState(false);
  const dialog = open && canWrite && policy.data ? <StopEngineDialog policy={policy.data} unitId={unitId} format={format} onClose={() => setOpen(false)} /> : null;
  return (
    <PolicySection
      title={STOP_DETECTION}
      help={stopEngineHelp()}
      canWrite={canWrite}
      ready={Boolean(policy.data)}
      onPropose={() => setOpen(true)}
      actions={<DerivedStopPreviewAction unitId={unitId} timezone={format.timezone} />}
      dialog={dialog}
    >
      <DataState state={dataStateOf(policy)} error={policy.error} onRetry={() => void policy.refetch()}>
        {policy.data && <StopEngineSummary policy={policy.data} format={format} />}
      </DataState>
    </PolicySection>
  );
}
