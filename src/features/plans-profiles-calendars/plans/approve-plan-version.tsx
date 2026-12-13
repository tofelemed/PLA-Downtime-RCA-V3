import { useId, useState } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useApprovePlan } from '@/api/v2/queries/plans';
import type { PlanVersionView } from '@/api/v2/types/plans';
import { approvalAccess, SEPARATION_OF_DUTIES_HINT } from '@/features/auth/approval-gate';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useCurrentUserId } from '@/features/auth/use-current-user-id';
import { ApproveButton } from '@/features/ux-kit/approve-button';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { RequiredMarker } from '@/features/ux-kit/form-field';
import { RefusalNotice } from '../components/refusal-notice';
import { useReturnPlan } from '../hooks/use-plan-review';
import { PERIODS_FIRST_REASON } from '../model/plan-version-facts';
import { GeneratePeriodsNow } from './generate-periods-now';
import { PeriodsWithoutTargetLink } from './periods-without-target-link';

export interface ApprovePlanVersionProps {
  version: PlanVersionView;
  timezone: string;
  /** the plan's approved version that approving this one supersedes, from the history (null: none) */
  supersedes: number | null;
  /** a generation started beside the blocked Approve (the Periods card follows its job) */
  onGenerationAccepted?: (jobId: string) => void;
}

const REPLACES_HINT = 'Replaces the change reason in the history.';

function ReturnToAuthor({ version, timezone, disabled }: { version: PlanVersionView; timezone: string; disabled: boolean }) {
  const back = useReturnPlan();
  const [reason, setReason] = useState('');
  return (
    <ConfirmDialog
      trigger={
        <Button variant="secondary" size="sm" disabled={disabled} data-testid="plan-return">
          Return to author…
        </Button>
      }
      title={`Return version ${version.version} to its author?`}
      description="The version goes back to draft. The author sees your reason and can change and resubmit it."
      confirmLabel="Return version"
      destructive
      confirmDisabled={!reason.trim()}
      onConfirm={() => back.submit({ planId: version.planId, expectedVersion: version.version, reason: reason.trim() }).then(() => setReason(''))}
    >
      <div className="space-y-1">
        <Label htmlFor="planReturnReason">
          Reason
          <RequiredMarker />
        </Label>
        <Textarea id="planReturnReason" data-testid="plan-return-reason" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />
      </div>
      <RefusalNotice error={back.error} timezone={timezone} />
    </ConfirmDialog>
  );
}

/** What approval does (ruling 12): the plan of record, the superseded version and the plan change proposals. */
function approvalText(version: PlanVersionView, supersedes: number | null): string {
  const record = `Version ${version.version} becomes the plan of record for its periods.`;
  if (supersedes === null) return record;
  return `${record} Version ${supersedes} is superseded. Reconciled periods in its window get a plan change proposal to review on their period page.`;
}

/**
 * "Approve version n…" (the Approval card's primary) and "Return to author…" (rulings 11, 12; Ask 34.1). Disabled
 * controls say why beside them: the author's own version, or periods not generated yet (with "Generate periods" beside it). The optional approval reason is
 * typed in the confirmation; the request stays `{ expectedVersion, reason? }`. Refusals are shown, not hidden.
 */
export function ApprovePlanVersion({ version, timezone, supersedes, onGenerationAccepted }: ApprovePlanVersionProps) {
  const approve = useApprovePlan();
  const reasonHintId = useId();
  const disabledId = useId();
  const [reason, setReason] = useState('');
  const [confirming, setConfirming] = useState(false);
  const { canApprovePlans, isSuperAdmin } = useCapabilities();
  const access = approvalAccess(canApprovePlans, version.createdBy, useCurrentUserId(), isSuperAdmin);
  if (access === 'hidden') return null;
  const blocked = access === 'own' ? SEPARATION_OF_DUTIES_HINT : version.periodsGeneratedAt ? null : PERIODS_FIRST_REASON;
  const kept = version.approvalReason !== undefined;
  const submit = () => approve.submit({ planId: version.planId, expectedVersion: version.version, reason: reason.trim() || undefined });
  return (
    <div className="space-y-2" data-testid="approve-plan">
      <div className="flex flex-wrap items-center gap-2">
        <ApproveButton access={access} size="sm" onClick={() => setConfirming(true)} disabled={approve.isPending || blocked !== null} aria-describedby={blocked ? disabledId : undefined} data-testid="approve-plan-submit">
          Approve version {version.version}…
        </ApproveButton>
        {version.approvalState === 'submitted' && <ReturnToAuthor version={version} timezone={timezone} disabled={access !== 'allowed'} />}
        <DisabledReason id={disabledId} reason={blocked} />
        {blocked === PERIODS_FIRST_REASON && <GeneratePeriodsNow version={version} timezone={timezone} onAccepted={onGenerationAccepted} />}
      </div>
      <RefusalNotice error={approve.error} timezone={timezone} />
      <PeriodsWithoutTargetLink error={approve.error} unitId={version.unitId} />
      <ConfirmDialog open={confirming} onOpenChange={setConfirming} title={`Approve plan version ${version.version}?`} description={approvalText(version, supersedes)} confirmLabel="Approve version" onConfirm={submit} size="md">
        <div className="space-y-1">
          <Label htmlFor="planApprovalReason">Approval reason (optional)</Label>
          <Textarea id="planApprovalReason" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} aria-describedby={kept ? undefined : reasonHintId} />
          {!kept && (
            <p id={reasonHintId} className="text-xs text-muted-foreground">
              {REPLACES_HINT}
            </p>
          )}
        </div>
        <RefusalNotice error={approve.error} timezone={timezone} />
        <PeriodsWithoutTargetLink error={approve.error} unitId={version.unitId} />
      </ConfirmDialog>
    </div>
  );
}
