import { useState } from 'react';
import { useRollbackRule } from '@/api/v2/queries/rules';
import type { RuleView } from '@/api/v2/types/rules';
import { Button } from '@/features/ux-kit/controls/button';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';
import { WhyField } from '../components/why-field';
import { useCodesSaveFeedback } from '../hooks/use-codes-save-feedback';

/**
 * "Restore…" after a confirmation that asks an optional "Why" (page 50 Asks 50.3, 50.5): the server adds a new version
 * with that definition, in force at once on one approver's word, with who and why kept in the history. Success is a
 * toast; a refusal is the red alert inside the dialog.
 */
export function RuleRollbackAction({ rule, version }: { rule: RuleView; version: number }) {
  const rollback = useRollbackRule();
  const feedback = useCodesSaveFeedback();
  const [open, setOpen] = useState(false);
  const [why, setWhy] = useState('');
  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (next) return;
    feedback.clearFailure();
    setWhy('');
  };
  const reason = why.trim();
  return (
    <>
      <Button size="sm" variant="secondary" onClick={() => setOpen(true)} data-testid="rule-rollback">
        Restore…
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={onOpenChange}
        title={`Restore version ${version}?`}
        description="Its definition becomes a new version in force from now on. The current version stays in the history."
        confirmLabel="Restore version"
        onConfirm={() => feedback.run(() => rollback.submit({ rule, toVersion: version, ...(reason ? { reason } : {}) }), `Version ${version} restored as the version in force`)}
      >
        <WhyField value={why} onChange={setWhy} />
        {feedback.alert}
      </ConfirmDialog>
    </>
  );
}
