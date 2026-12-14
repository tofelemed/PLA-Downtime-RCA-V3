import { useState } from 'react';
import { useGrantScope } from '@/api/v2/queries/administration-users';
import { Button } from '@/features/ux-kit/controls/button';
import { DialogShell } from '@/features/ux-kit/controls/dialog-shell';
import { useCommandFeedback } from '@/features/admin/shared/use-command-feedback';
import { ActionIcon } from '@/lib/icons';
import { EMPTY_SCOPE_CHOICE, scopeOf } from '../model/scope-choice';
import { GrantFooter } from './grant-footer';
import { GrantScopeFields } from './grant-scope-fields';

/** Grant a scope role (viewer, reliability engineer, …) in the whole plant or one unit: two fields on the shared dialog shell. */
export function GrantScopeDialog({ userId, userName }: { userId: string; userName: string }) {
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState(EMPTY_SCOPE_CHOICE);
  const grant = useGrantScope();
  const feedback = useCommandFeedback();

  const close = (next: boolean) => {
    setOpen(next);
    if (!next) setChoice(EMPTY_SCOPE_CHOICE);
  };
  const submit = async () => {
    try {
      await feedback(() => grant.submit({ userId, ...scopeOf(choice) }), 'Access granted');
      close(false);
    } catch {
      // the toast explains the refusal; the dialog stays open
    }
  };
  const footer = <GrantFooter onCancel={() => close(false)} onGrant={() => void submit()} pending={grant.isPending} blocked={choice.role ? null : 'Choose a role.'} />;

  return (
    <DialogShell
      open={open}
      onOpenChange={close}
      trigger={
        <Button variant="secondary" size="sm">
          <ActionIcon.add aria-hidden="true" />
          Grant access
        </Button>
      }
      title={`Grant access to ${userName}`}
      footer={footer}
      testId="grant-scope-dialog"
    >
      <div className="space-y-4">
        <GrantScopeFields value={choice} onChange={setChoice} />
      </div>
    </DialogShell>
  );
}
