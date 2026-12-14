import { useId, useState, type FormEvent } from 'react';
import { useGrantScope, useUserLookup } from '@/api/v2/queries/administration-users';
import { V2ApiError } from '@/api/v2/errors';
import type { UserView } from '@/api/v2/types/administration';
import { Button } from '@/features/ux-kit/controls/button';
import { Input } from '@/features/ux-kit/controls/input';
import { DialogShell } from '@/features/ux-kit/controls/dialog-shell';
import { FormField } from '@/features/admin/shared/form-field';
import { useCommandFeedback } from '@/features/admin/shared/use-command-feedback';
import { roleLabel } from '@/features/ux-kit/labels';
import { ActionIcon } from '@/lib/icons';
import { EMPTY_SCOPE_CHOICE, scopeOf } from '../model/scope-choice';
import { GrantFooter } from './grant-footer';
import { GrantScopeFields } from './grant-scope-fields';

function LookupResult({ email, user, error, loading }: { email: string | null; user: UserView | null; error: unknown; loading: boolean }) {
  if (!email) return null;
  if (loading) return <p className="text-sm text-muted-foreground">Looking up {email}…</p>;
  if (error) {
    const notFound = error instanceof V2ApiError && error.status === 404;
    return (
      <p role="alert" className="text-sm text-destructive">
        {notFound ? 'No user of your organization has this e-mail.' : 'The user could not be looked up. Try again.'}
      </p>
    );
  }
  if (!user) return null;
  return (
    <p className="text-[13px]" data-testid="lookup-result">
      {user.name} · {roleLabel(user.role)} · Home plant: {user.tenantName ?? user.organizationName ?? 'none'}
    </p>
  );
}

/**
 * Grant a first role in this plant to a user of the organization, found by exact e-mail (owner decision
 * 2026-10-12): the user then appears in the plant's users with a "From <home plant>" badge. The shared dialog shell
 * (owner 14 Dec 2026), opened by a grey button in the users card head.
 */
export function GrantByEmailDialog() {
  const emailId = useId();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [email, setEmail] = useState<string | null>(null);
  const [choice, setChoice] = useState(EMPTY_SCOPE_CHOICE);
  const lookup = useUserLookup(email);
  const grant = useGrantScope();
  const feedback = useCommandFeedback();
  const found = email && !lookup.isError ? (lookup.data ?? null) : null;

  const reset = (next: boolean) => {
    setOpen(next);
    if (next) return;
    setDraft('');
    setEmail(null);
    setChoice(EMPTY_SCOPE_CHOICE);
  };
  const find = (event: FormEvent) => {
    event.preventDefault();
    setEmail(draft.trim() || null);
  };
  const submit = async () => {
    if (!found) return;
    try {
      await feedback(() => grant.submit({ email: found.email, ...scopeOf(choice) }), `Access granted to ${found.name}`);
      reset(false);
    } catch {
      // the toast explains the refusal; the dialog stays open
    }
  };
  const blocked = !found ? 'Find the user by e-mail first.' : choice.role ? null : 'Choose a role.';
  const footer = <GrantFooter onCancel={() => reset(false)} onGrant={() => void submit()} pending={grant.isPending} blocked={blocked} />;

  return (
    <DialogShell
      open={open}
      onOpenChange={reset}
      trigger={
        <Button variant="secondary" size="sm">
          <ActionIcon.add aria-hidden="true" />
          Grant access…
        </Button>
      }
      title="Grant access to a user of another plant"
      footer={footer}
      testId="grant-by-email-dialog"
    >
      <div className="space-y-4">
        <form onSubmit={find}>
          <FormField htmlFor={emailId} label="E-mail">
            <div className="flex gap-2">
              <Input id={emailId} type="email" value={draft} autoComplete="off" className="w-72 max-w-full" title="The exact e-mail of a user of your organization" onChange={(e) => setDraft(e.target.value)} />
              <Button type="submit" variant="secondary" disabled={!draft.trim()} title={draft.trim() ? undefined : 'Enter an e-mail first.'}>
                Find
              </Button>
            </div>
          </FormField>
        </form>
        <LookupResult email={email} user={found} error={lookup.error} loading={lookup.isLoading} />
        {found && <GrantScopeFields value={choice} onChange={setChoice} />}
      </div>
    </DialogShell>
  );
}
