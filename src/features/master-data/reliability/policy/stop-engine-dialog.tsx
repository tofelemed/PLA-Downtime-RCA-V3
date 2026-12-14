import { useState } from 'react';
import { useRecordStopEnginePolicy } from '@/api/v2/queries/reliability-policies';
import type { StopEnginePolicy, StopEngineSettings } from '@/api/v2/types/stop-policy';
import { backdateBodyOf, EMPTY_BACKDATE } from '@/features/policy-backdate/backdate-model';
import { isSeedNote } from '@/features/ux-kit/format/built-in-default';
import type { FormStep } from '@/features/ux-kit/step-form';
import type { ReliabilityFormat } from '../shared/use-reliability-format';
import { PolicyStepDialog } from './policy-step-dialog';
import { PolicySummary } from './policy-summary';
import { DetectionStep, DuplicatesStep } from './stop-engine-form';
import { secondsBlocked, stopEngineRows } from './stop-engine-model';
import { usePolicyRecord } from './use-policy-record';
import { backdateBlocked, notesRows, refusedStepOf } from './version-notes-model';
import { VersionNotesStep } from './version-notes-step';

/** The card's name on screen: how stops are detected, merged and grouped (UI review 51.2; "engine" is not shown). */
export const STOP_DETECTION = 'Stop detection';
const NOTES_STEP = 2;

const recordLabel = (backdated: boolean) => (backdated ? 'Send backdated stop detection settings for approval' : 'Send stop detection settings for approval');

export interface StopEngineDialogProps {
  policy: StopEnginePolicy;
  /** '' = the plant-wide version */
  unitId: string;
  format: ReliabilityFormat;
  onClose: () => void;
}

/** The POST body: only the DTO fields, never the version metadata returned by GET. */
function bodyOf(values: StopEngineSettings, unitId: string, notes: string) {
  const { deriveFromState, debounceSeconds, restartConfirmSeconds, duplicateToleranceSeconds, autoMergeDuplicates, incidentWindowSeconds } = values;
  return { ...(unitId ? { unitId } : {}), deriveFromState, debounceSeconds, restartConfirmSeconds, duplicateToleranceSeconds, autoMergeDuplicates, incidentWindowSeconds, notes };
}

/**
 * A new version of the stop detection settings, starting from the settings in force, in steps (owner 14 Dec 2026):
 * Detection → Duplicates → Notes (and the commissioning backdate) → Review; a second person approves it (C02).
 */
export function StopEngineDialog({ policy, unitId, format, onClose }: StopEngineDialogProps) {
  const [values, setValues] = useState<StopEngineSettings>(policy);
  const [notes, setNotes] = useState(isSeedNote(policy.notes) ? '' : (policy.notes ?? ''));
  const [backdate, setBackdate] = useState(EMPTY_BACKDATE);
  const command = useRecordStopEnginePolicy();
  const record = usePolicyRecord(STOP_DETECTION, unitId, format);
  const set = (patch: Partial<StopEngineSettings>) => setValues((current) => ({ ...current, ...patch }));
  const busy = command.isPending;
  const steps: FormStep[] = [
    { key: 'detection', label: 'Detection', content: <DetectionStep values={values} set={set} />, blockedReason: secondsBlocked(values, ['debounceSeconds', 'restartConfirmSeconds']) },
    { key: 'duplicates', label: 'Duplicates', content: <DuplicatesStep values={values} set={set} />, blockedReason: secondsBlocked(values, ['duplicateToleranceSeconds', 'incidentWindowSeconds']) },
    { key: 'notes', label: 'Notes', content: <VersionNotesStep idPrefix="stop-engine" notes={notes} setNotes={setNotes} backdate={backdate} setBackdate={setBackdate} disabled={busy} />, blockedReason: backdateBlocked(backdate) },
    { key: 'review', label: 'Review', content: <PolicySummary rows={[...stopEngineRows(values, format), ...notesRows(notes, backdate, format.dateTime)]} testId="stop-engine-review" /> },
  ];
  const submit = () => void record.record(() => command.submit({ ...bodyOf(values, unitId, notes), ...backdateBodyOf(backdate) }));
  return (
    <PolicyStepDialog
      title={`${STOP_DETECTION}: new version`}
      testId="stop-engine-dialog"
      steps={steps}
      submitLabel={recordLabel(backdate.effectiveFrom !== null)}
      submitting={busy}
      onSubmit={submit}
      record={record}
      refusedStep={refusedStepOf(NOTES_STEP)}
      onClose={onClose}
    />
  );
}
