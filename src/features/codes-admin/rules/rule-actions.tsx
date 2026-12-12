import { useState } from 'react';
import { useActivateRule, useRetireRule } from '@/api/v2/queries/rules';
import type { RuleView } from '@/api/v2/types/rules';
import { Button } from '@/features/ux-kit/controls/button';
import { approvalAccess, SEPARATION_OF_DUTIES_HINT } from '@/features/auth/approval-gate';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { ApproveButton } from '@/features/ux-kit/approve-button';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { WhyField } from '../components/why-field';
import { useCodesSaveFeedback } from '../hooks/use-codes-save-feedback';

/**
 * One confirmation and its feedback: success is a toast, a refusal the red alert inside the dialog (which
 * stays open); closing it clears the last refusal.
 */
function useConfirm() {
  const [open, setOpen] = useState(false);
  const feedback = useCodesSaveFeedback();
  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) feedback.clearFailure();
  };
  return { open, setOpen, onOpenChange, run: feedback.run, alert: feedback.alert };
}

const SOD_REASON_ID = 'rule-activate-reason';

/**
 * "Activate draft…" in the definition card's head (page 50 ruling 27): a second person's act (403 SEPARATION_OF_DUTIES
 * for the draft's author, who sees it disabled with the reason beside it); roles that can never approve see nothing.
 * The confirmation asks an optional "Why", kept in the history (Ask 50.3).
 */
export function RuleActivateAction({ rule, currentUserId }: { rule: RuleView; currentUserId: string | null }) {
  const { canApproveRules, isSuperAdmin } = useCapabilities();
  const activate = useActivateRule();
  const activation = useConfirm();
  const [why, setWhy] = useState('');
  if (rule.state === 'retired' || !rule.draft) return null;
  const access = approvalAccess(canApproveRules, rule.draft.authorId, currentUserId, isSuperAdmin);
  const onOpenChange = (next: boolean) => {
    activation.onOpenChange(next);
    if (!next) setWhy('');
  };
  const reason = why.trim();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <ApproveButton variant="outline" access={access} reasonId={SOD_REASON_ID} onClick={() => activation.setOpen(true)} data-testid="rule-activate">
        Activate draft…
      </ApproveButton>
      {access === 'own' && <DisabledReason id={SOD_REASON_ID} reason={SEPARATION_OF_DUTIES_HINT} />}
      <ConfirmDialog
        open={activation.open}
        onOpenChange={onOpenChange}
        title={`Activate the draft of “${rule.name}”?`}
        description="The draft becomes the version in force for new events from now on. Earlier versions stay and can be restored."
        confirmLabel="Activate rule"
        onConfirm={() => activation.run(() => activate.submit({ rule, ...(reason ? { reason } : {}) }), `“${rule.name}” activated`)}
      >
        <WhyField value={why} onChange={setWhy} />
        {activation.alert}
      </ConfirmDialog>
    </div>
  );
}

/** Where a retire's reason is kept (owner D35): with the rule, read on its decided approval. */
const RETIRE_KEPT_IN = 'kept with the rule and shown on its approval record';

/**
 * "Retire rule…" apart at the definition card's foot (ruling 27), for rule approvers; a retired rule stays retired. The
 * confirmation asks the same optional "Why" as Activate (owner D35).
 */
export function RuleRetireAction({ rule }: { rule: RuleView }) {
  const { canApproveRules } = useCapabilities();
  const retire = useRetireRule();
  const retirement = useConfirm();
  const [why, setWhy] = useState('');
  if (rule.state === 'retired' || !canApproveRules) return null;
  const onOpenChange = (next: boolean) => {
    retirement.onOpenChange(next);
    if (!next) setWhy('');
  };
  const reason = why.trim();
  return (
    <>
      <Button variant="destructive" onClick={() => retirement.setOpen(true)} data-testid="rule-retire">
        Retire rule…
      </Button>
      <ConfirmDialog
        open={retirement.open}
        onOpenChange={onOpenChange}
        title={`Retire “${rule.name}”?`}
        description="The rule stops applying to new events. Its versions are kept; a retired rule cannot be activated again."
        confirmLabel="Retire rule"
        destructive
        onConfirm={() => retirement.run(() => retire.submit({ rule, ...(reason ? { reason } : {}) }), `“${rule.name}” retired`)}
      >
        <WhyField value={why} onChange={setWhy} keptIn={RETIRE_KEPT_IN} />
        {retirement.alert}
      </ConfirmDialog>
    </>
  );
}
