import { useState } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useDecideRateImport } from '@/api/v2/queries/profile-commands';
import type { RateImportView } from '@/api/v2/types/profiles';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useCurrentUserId } from '@/features/auth/use-current-user-id';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';
import { useSaveFeedback } from '@/features/ux-kit/save-result';
import { SaveRefusalAlert } from '../components/save-refusal-alert';

const OWN_IMPORT = 'You imported this file: another manager approver approves or returns it.';

/** "Return…": the reason is required (owner D24, page 53 Ask 53.2). */
function ReturnImport({ view, timezone, onDecided }: RateImportDecisionProps) {
  const decide = useDecideRateImport();
  const feedback = useSaveFeedback();
  const [reason, setReason] = useState('');
  const submit = () => feedback.run(() => decide.submit({ importId: view.id, decision: 'return', reason }), 'Rate import returned').then(onDecided);
  return (
    <ConfirmDialog
      trigger={<Button size="sm" variant="secondary">Return…</Button>}
      title="Return this rate import?"
      description="Nothing is stored; the importer sees your reason and can send a corrected file."
      confirmLabel="Return import"
      confirmDisabled={!reason.trim()}
      confirmDisabledReason="Enter the reason first."
      onConfirm={submit}
      size="md"
    >
      <SaveRefusalAlert error={feedback.failure} timezone={timezone} />
      <div className="space-y-1">
        <Label htmlFor="importReturnReason">Reason</Label>
        <Textarea id="importReturnReason" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />
      </div>
    </ConfirmDialog>
  );
}

export interface RateImportDecisionProps {
  view: RateImportView;
  timezone: string;
  /** the decision was stored: the status is read again */
  onDecided: () => void;
}

/**
 * The second person's decision on a rate import waiting for approval (owner D24, page 53 Ask 53.2): "Approve…" (the
 * rates are stored as approved and the earlier revision retired) or "Return…" with a reason, for manager approvers
 * other than the importer (a SuperAdmin may decide its own); the importer reads why the buttons are not there.
 */
export function RateImportDecision({ view, timezone, onDecided }: RateImportDecisionProps) {
  const { canApproveProfiles, isSuperAdmin } = useCapabilities();
  const userId = useCurrentUserId();
  const decide = useDecideRateImport();
  const feedback = useSaveFeedback();
  if (view.state !== 'awaiting_approval' || !canApproveProfiles) return null;
  if (view.importedBy && view.importedBy === userId && !isSuperAdmin) {
    return (
      <p className="text-xs text-muted-foreground" data-testid="own-import">
        {OWN_IMPORT}
      </p>
    );
  }
  const approve = () => feedback.run(() => decide.submit({ importId: view.id, decision: 'approve' }), 'Rate import approved').then(onDecided);
  return (
    <div className="flex flex-wrap items-center gap-2" data-testid="rate-import-decision">
      <ReturnImport view={view} timezone={timezone} onDecided={onDecided} />
      <ConfirmDialog
        trigger={<Button size="sm" data-testid="rate-import-approve">Approve…</Button>}
        title="Approve this rate import?"
        description="Its rates are stored as approved versions in your name, and the earlier revision of the same document is retired. New plans and calculations from their start use them."
        confirmLabel="Approve import"
        onConfirm={approve}
        size="md"
      >
        <SaveRefusalAlert error={feedback.failure} timezone={timezone} />
      </ConfirmDialog>
    </div>
  );
}
