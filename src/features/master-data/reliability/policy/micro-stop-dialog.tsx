import { useState } from 'react';
import { useRecordMicroStopPolicy } from '@/api/v2/queries/reliability-policies';
import type { MicroStopPolicyView } from '@/api/v2/types/reliability';
import { backdateBodyOf, EMPTY_BACKDATE } from '@/features/policy-backdate/backdate-model';
import { PLANT_WIDE_POLICY_MESSAGES } from '@/features/ux-kit/errors';
import type { FormStep } from '@/features/ux-kit/step-form';
import type { ReliabilityFormat } from '../shared/use-reliability-format';
import { ThresholdsStep } from './micro-stop-form';
import { microStopRows } from './micro-stop-rows';
import { microStopBodyOf, microStopDraftOf, microStopErrors, type MicroStopDraft } from './micro-stop-form-model';
import { PolicyStepDialog } from './policy-step-dialog';
import { PolicySummary } from './policy-summary';
import { CORRECT_FIRST } from './stop-engine-model';
import { TripReasonsEditor } from './trip-reasons-editor';
import { usePolicyRecord } from './use-policy-record';
import { backdateBlocked, notesRows, refusedStepOf } from './version-notes-model';
import { VersionNotesStep } from './version-notes-step';

export const MICRO_STOPS = 'Micro-stops and trips';
const NOTES_STEP = 2;

export interface MicroStopDialogProps {
  /** '' = the plant-wide version */
  unitId: string;
  current: MicroStopPolicyView;
  format: ReliabilityFormat;
  /** "CODE · Name" of a trip reason */
  names: (code: string) => string;
  onClose: () => void;
}

/** The draft as the card reads it, for the review step. */
const reviewOf = (draft: MicroStopDraft) => ({
  seconds: Number(draft.microStopSeconds),
  classes: draft.classes.map((row) => [row.assetClass.trim(), Number(row.seconds)] as const),
  tripCodes: [...new Set(draft.tripCodes.map((code) => code.trim()).filter(Boolean))],
});

/**
 * A new micro-stop version of the unit or plant in steps (owner 14 Dec 2026): Thresholds → Trip reasons → Notes (and the
 * commissioning backdate) → Review, sent for a second person's approval; every other policy field is kept.
 */
export function MicroStopDialog({ unitId, current, format, names, onClose }: MicroStopDialogProps) {
  const [draft, setDraft] = useState<MicroStopDraft>(() => microStopDraftOf(current));
  const [backdate, setBackdate] = useState(EMPTY_BACKDATE);
  const command = useRecordMicroStopPolicy();
  const record = usePolicyRecord('Micro-stop settings', unitId, format);
  const set = (change: Partial<MicroStopDraft>) => setDraft((d) => ({ ...d, ...change }));
  const errors = microStopErrors(draft);
  const busy = command.isPending;
  const steps: FormStep[] = [
    { key: 'thresholds', label: 'Thresholds', content: <ThresholdsStep draft={draft} set={set} errors={errors} />, blockedReason: Object.keys(errors).length > 0 ? CORRECT_FIRST : null },
    { key: 'trips', label: 'Trip reasons', content: <TripReasonsEditor codes={draft.tripCodes} onChange={(tripCodes) => set({ tripCodes })} disabled={busy} /> },
    { key: 'notes', label: 'Notes', content: <VersionNotesStep idPrefix="micro" notes={draft.notes} setNotes={(notes) => set({ notes })} backdate={backdate} setBackdate={setBackdate} disabled={busy} />, blockedReason: backdateBlocked(backdate) },
    { key: 'review', label: 'Review', content: <PolicySummary rows={[...microStopRows(reviewOf(draft), format, names), ...notesRows(draft.notes, backdate, format.dateTime)]} testId="micro-stop-review" /> },
  ];
  const submit = () => void record.record(() => command.submit({ ...microStopBodyOf(unitId, draft), ...backdateBodyOf(backdate) }));
  return (
    <PolicyStepDialog
      title={`${MICRO_STOPS}: new version`}
      testId="micro-stop-dialog"
      steps={steps}
      submitLabel={backdate.effectiveFrom ? 'Send backdated version for approval' : 'Send new version for approval'}
      submitting={busy}
      onSubmit={submit}
      record={record}
      refusedStep={refusedStepOf(NOTES_STEP)}
      context={PLANT_WIDE_POLICY_MESSAGES}
      onClose={onClose}
    />
  );
}
