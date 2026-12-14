import { useState } from 'react';
import { useUpdateRcaAction } from '@/api/v2/queries/rca-commands';
import type { RcaActionView } from '@/api/v2/types/rca';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useCurrentUserId } from '@/features/auth/use-current-user-id';
import { useUserNames } from '@/features/ux-kit/labels';
import type { ActionAccess } from '../model/action-access';
import { buildCompletionPatch, buildOwnerEvidencePatch, completionFormOf, type CompletionForm } from '../model/action-form';
import { useRcaFormat } from '../use-rca-format';

export interface CompletionFormState {
  form: CompletionForm;
  set: (patch: Partial<CompletionForm>) => void;
  /** "Save evidence" (false) or "Mark done" (true): the same PATCH as before, the owner who is not a writer sending evidence only */
  save: (markDone: boolean) => void;
  pending: boolean;
  error: unknown;
}

/**
 * CA4 completion of one action, shared by the Completion card (fields, Save evidence) and the page header (Mark done), so
 * Mark done sends what the card shows. Mount it with `key={action.rowVersion}` to start again from a saved version.
 */
export function useCompletionForm(action: RcaActionView, access: ActionAccess): CompletionFormState {
  const update = useUpdateRcaAction();
  const { timezone } = useRcaFormat();
  const [form, setForm] = useState<CompletionForm>(() => completionFormOf(action, timezone));
  const set = (patch: Partial<CompletionForm>) => setForm((current) => ({ ...current, ...patch }));
  const save = (markDone: boolean) => {
    const body = access.ownerOnly ? buildOwnerEvidencePatch(form) : buildCompletionPatch(form, markDone, timezone);
    void update.submit({ action, body }).catch(() => null);
  };
  return { form, set, save, pending: update.isPending, error: update.error };
}

export const OWNER_DONE_REASON = 'You own this action, so someone else checks the evidence and marks it done (separation of duties).';

/**
 * CA4: the owner never marks their own action done, and a named verifier is the only one who does (SuperAdmin
 * excepted); the server refuses both with 403. Null when the user may mark it done.
 */
export function useDoneBlockedReason(action: Pick<RcaActionView, 'ownerId' | 'verifierId'>): string | null {
  const userId = useCurrentUserId();
  const { isSuperAdmin } = useCapabilities();
  const users = useUserNames(action.verifierId ? [action.verifierId] : []);
  if (isSuperAdmin) return null;
  if (action.ownerId && userId === action.ownerId) return OWNER_DONE_REASON;
  if (action.verifierId && userId !== action.verifierId) return `${users.nameOf(action.verifierId)} is the named verifier of this action and marks it done.`;
  return null;
}
