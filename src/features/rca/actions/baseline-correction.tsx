import { useState } from 'react';
import { useDecideBaselineCorrection, useProposeBaselineCorrection } from '@/api/v2/queries/rca-commands';
import type { RcaActionView } from '@/api/v2/types/rca';
import type { RcaActionBaseline, RcaBaselineCorrection } from '@/api/v2/types/rca-workflow';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/contexts/AuthContext';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { FormField } from '@/features/ux-kit/form-field';
import { labelOf, useUserNames } from '@/features/ux-kit/labels';
import { RCA_CORRECTION_STATUS_LABELS } from '@/features/ux-kit/labels/rca-labels';
import { SelfDecisionBadge } from '@/features/ux-kit/self-decision-badge';
import { selfDecisionKindOf } from '@/features/ux-kit/self-decision-kind';
import { RcaErrorAlert } from '../components/rca-error-alert';
import { useRcaApprover } from '../use-rca-approver';
import { useOptionalCaseWorkspace } from '../case/case-context';
import { keptCorrectionOf } from '../model/baseline-in-force';
import { useCanWriteRca } from './use-can-write-rca';

const MIN_REASON = 10;
const CORRECTION_INFO =
  'A manager approver approves it before it counts; until then an approved correction stays in force. SuperAdmin may approve their own correction.';

/** An approved correction is the one in force (owner, 14 Nov 2026: it stays in force until a newer one is approved). */
function statusText(correction: RcaBaselineCorrection): string {
  const label = labelOf(RCA_CORRECTION_STATUS_LABELS, correction.status).toLowerCase();
  return correction.status === 'approved' ? `${label}, in force` : label;
}

function CorrectionState({ correction, selfDecided, testId = 'baseline-correction' }: { correction: RcaBaselineCorrection; selfDecided?: boolean; testId?: string }) {
  const users = useUserNames();
  return (
    <p className="text-xs" data-testid={testId}>
      Correction to {correction.value} ({statusText(correction)}): {correction.reason}
      {correction.proposedBy ? ` · proposed by ${users.nameOf(correction.proposedBy)}` : ''}
      {correction.decidedBy ? ` · decided by ${users.nameOf(correction.decidedBy)}` : ''}
      {correction.note ? ` · ${correction.note}` : ''}{' '}
      <SelfDecisionBadge selfDecided={selfDecided} kind={selfDecisionKindOf(correction.status)} />
    </p>
  );
}

/** Why "Propose" is disabled (owner rule: disabled buttons say why); null when it may be sent. */
function proposeBlockedReason(value: string, reason: string): string | null {
  if (value.trim() === '') return 'Enter the corrected value.';
  return reason.trim().length < MIN_REASON ? `Write a reason of at least ${MIN_REASON} characters.` : null;
}

function ProposeForm({ action }: { action: RcaActionView }) {
  const propose = useProposeBaselineCorrection();
  const [value, setValue] = useState('');
  const [reason, setReason] = useState('');
  const blocked = proposeBlockedReason(value, reason);
  const ready = blocked === null && !propose.isPending;
  const submit = () => void propose.submit({ action, body: { value: value.trim(), reason: reason.trim() } }).catch(() => null);
  const prefix = `correction-${action.id}`;
  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-xs text-muted-foreground">Propose a correction of the baseline</summary>
      <div className="mt-2 grid gap-2 md:grid-cols-[14rem_1fr_auto] md:items-start">
        <FormField id={`${prefix}-value`} label="Corrected value" hint={CORRECTION_INFO}>
          <Input id={`${prefix}-value`} className="h-9" inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} />
        </FormField>
        <div className="space-y-1">
          <Label htmlFor={`${prefix}-reason`}>Reason (at least {MIN_REASON} characters)</Label>
          <Input id={`${prefix}-reason`} className="h-9" value={reason} maxLength={2000} onChange={(e) => setReason(e.target.value)} />
        </div>
        <Button size="sm" className="md:mt-6" disabled={!ready} aria-describedby={blocked ? `${prefix}-blocked` : undefined} onClick={submit} data-testid="propose-correction">
          Propose
        </Button>
      </div>
      <DisabledReason id={`${prefix}-blocked`} reason={blocked} />
      {propose.error ? <RcaErrorAlert error={propose.error} /> : null}
    </details>
  );
}

function DecideButtons({ action }: { action: RcaActionView }) {
  const decide = useDecideBaselineCorrection();
  const [note, setNote] = useState('');
  const run = (approve: boolean) => void decide.submit({ action, body: { approve, ...(note.trim() ? { note: note.trim() } : {}) } }).catch(() => null);
  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-end gap-2">
        <div className="space-y-1">
          <Label htmlFor={`decision-${action.id}`}>Decision note (optional)</Label>
          <Input id={`decision-${action.id}`} className="h-9" value={note} maxLength={2000} onChange={(e) => setNote(e.target.value)} />
        </div>
        <Button size="sm" disabled={decide.isPending} onClick={() => run(true)} data-testid="approve-correction">
          Approve correction
        </Button>
        <Button size="sm" variant="outline" disabled={decide.isPending} onClick={() => run(false)} data-testid="reject-correction">
          Reject correction
        </Button>
      </div>
      {decide.error ? <RcaErrorAlert error={decide.error} /> : null}
    </div>
  );
}

/** The approved correction in force, listed apart while a newer proposal waits or after it was rejected. */
function KeptCorrection({ action, baseline }: { action: RcaActionView; baseline: RcaActionBaseline }) {
  const kept = keptCorrectionOf(baseline);
  if (!kept) return null;
  return <CorrectionState correction={kept} selfDecided={action.approvedCorrectionSelfDecided} testId="baseline-correction-in-force" />;
}

/**
 * CA3: the counted baseline is corrected only by a proposal (with a reason) that someone else approves. The approved
 * correction in force is listed first while a newer proposal waits or after it was rejected (owner, 14 Nov 2026).
 */
export function BaselineCorrection({ action, baseline }: { action: RcaActionView; baseline: RcaActionBaseline }) {
  const { isSuperAdmin } = useCapabilities();
  const canWriteRca = useCanWriteRca();
  const approver = useRcaApprover();
  const { session } = useAuth();
  const correction = baseline.correction ?? null;
  const pending = correction?.status === 'pending';
  const frozen = useOptionalCaseWorkspace()?.closed ?? false;
  const canDecide = !frozen && pending && approver && (isSuperAdmin || correction?.proposedBy !== session?.user.id);
  return (
    <div className="space-y-1">
      <KeptCorrection action={action} baseline={baseline} />
      {correction && <CorrectionState correction={correction} selfDecided={action.baselineCorrectionSelfDecided} />}
      {canDecide && <DecideButtons action={action} />}
      {canWriteRca && !pending && !baseline.declared && <ProposeForm action={action} />}
    </div>
  );
}
