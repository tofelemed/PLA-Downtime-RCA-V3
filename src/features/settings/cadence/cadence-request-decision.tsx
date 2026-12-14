import { useState } from 'react';
import { useDecideCadence } from '@/api/v2/queries/unit-cadence';
import type { UnitPeriodGrainView } from '@/api/v2/types/unit-cadence';
import { Button } from '@/features/ux-kit/controls/button';
import { Textarea } from '@/components/ui/textarea';
import { approvalAccess, SEPARATION_OF_DUTIES_HINT } from '@/features/auth/approval-gate';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useCurrentUserId } from '@/features/auth/use-current-user-id';
import { CommandError } from '@/features/event-hub/components/command-error';
import { useCalendarPreference } from '@/lib/dates';
import { cadenceTimeline, previewText, timelineText } from './cadence-model';
import { CadenceRebuildProgress } from './cadence-rebuild-progress';

/** Approve, or Reject with its required reason; the server checks the roles and separation of duties again. */
function Decide({ requestId }: { requestId: string }) {
  const decide = useDecideCadence();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [jobId, setJobId] = useState<string | null>(null);
  const send = (action: 'approve' | 'reject') =>
    void decide
      .submit({ requestId, action, ...(action === 'reject' ? { reason } : {}) })
      .then((outcome) => setJobId(outcome?.kind === 'queued' ? outcome.jobId : null))
      .catch(() => undefined);
  if (jobId) return <CadenceRebuildProgress jobId={jobId} />;
  return (
    <div className="space-y-2">
      <CommandError error={decide.error} />
      {rejecting && <Textarea aria-label="Reason for rejecting" value={reason} maxLength={500} onChange={(event) => setReason(event.target.value)} />}
      <div className="flex flex-wrap gap-2">
        {!rejecting && (
          <Button size="sm" disabled={decide.isPending} onClick={() => send('approve')}>
            Approve
          </Button>
        )}
        {rejecting ? (
          <Button size="sm" variant="secondary" disabled={decide.isPending || !reason.trim()} onClick={() => send('reject')}>
            Reject request
          </Button>
        ) : (
          <Button size="sm" variant="secondary" onClick={() => setRejecting(true)}>
            Reject…
          </Button>
        )}
      </div>
    </div>
  );
}

/**
 * An open cadence request of a unit (P4 4.10b, A22): what it asks, what the server's stored preview says it rebuilds,
 * and Approve / Reject for an approver who did not author it. The author reads why they cannot approve it.
 */
export function CadenceRequestDecision({ rows }: { rows: readonly UnitPeriodGrainView[] }) {
  const pref = useCalendarPreference();
  const { canApproveLossAccounting, isSuperAdmin } = useCapabilities();
  const userId = useCurrentUserId();
  const [first] = rows;
  const access = approvalAccess(canApproveLossAccounting, first.createdBy, userId, isSuperAdmin);
  const asked = timelineText(cadenceTimeline(rows.map((row) => ({ ...row, state: 'approved' })), null), pref);
  return (
    <div className="space-y-2 rounded-md bg-surface-raised p-3 text-sm" data-testid="cadence-request">
      <p>
        <span className="font-medium">Waiting for approval:</span> {asked}
      </p>
      {first.preview && <p className="text-muted-foreground" data-testid="cadence-preview">{previewText(first.preview, pref)}</p>}
      <p className="text-muted-foreground">Reason: {first.reason}</p>
      {access === 'allowed' && <Decide requestId={first.requestId} />}
      {access === 'own' && <p className="text-muted-foreground">{SEPARATION_OF_DUTIES_HINT}</p>}
    </div>
  );
}
