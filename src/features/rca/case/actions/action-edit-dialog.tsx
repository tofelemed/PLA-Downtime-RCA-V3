import { useId, useState } from 'react';
import { useUpdateRcaAction } from '@/api/v2/queries/rca-commands';
import type { RcaActionView } from '@/api/v2/types/rca';
import { Button } from '@/features/ux-kit/controls/button';
import { DialogShell } from '@/features/ux-kit/controls/dialog-shell';
import { Input } from '@/features/ux-kit/controls/input';
import { DateInput } from '@/features/ux-kit/date-inputs';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { FormField } from '@/features/ux-kit/form-field';
import { FORM_SELECT_CLASS, FormPart } from '@/features/ux-kit/form-part';
import { useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';
import { OwnerSelect } from '../../actions/owner-select';
import { RecommendationSelect } from '../../actions/recommendation-select';
import { VerificationPlanFields } from '../../actions/verification-plan-fields';
import { RcaErrorAlert } from '../../components/rca-error-alert';
import { actionEditFormOf, buildActionEditPatch, type ActionEditForm } from '../../model/action-edit';
import { ACTION_TITLE_MISSING, saveActionBlockedReason } from '../../model/action-form-reasons';
import { useRcaFormat } from '../../use-rca-format';
import { useCaseWorkspace } from '../case-context';

/** Server 409 VERIFICATION_WINDOW_LOCKED: the reason on hover of the two date fields (P03 §5). */
export const WINDOW_LOCKED = 'The verification window is fixed once the action is done; reopen the action to change it.';

interface PartProps {
  form: ActionEditForm;
  set: (patch: Partial<ActionEditForm>) => void;
}

function ActionPart({ form, set }: PartProps) {
  const { rca } = useCaseWorkspace();
  return (
    <FormPart title="Action">
      <FormField id="action-edit-title" label="Action" required error={form.title.trim() === '' ? ACTION_TITLE_MISSING : null}>
        <Input id="action-edit-title" value={form.title} maxLength={255} onChange={(e) => set({ title: e.target.value })} />
      </FormField>
      <OwnerSelect id="action-edit-owner" selectClass={FORM_SELECT_CLASS} value={form.ownerId} onChange={(ownerId) => set({ ownerId })} />
      {(rca.recommendations.length > 0 || form.recommendationId) && (
        <RecommendationSelect id="action-edit-recommendation" value={form.recommendationId} recommendations={rca.recommendations} onChange={(recommendationId) => set({ recommendationId })} />
      )}
      <DateInput id="action-edit-due" label="Due" value={form.dueDate} onChange={(dueDate) => set({ dueDate })} />
    </FormPart>
  );
}

function PlanPart({ form, set, locked }: PartProps & { locked: boolean }) {
  return (
    <FormPart title="Verification plan">
      <VerificationPlanFields idPrefix="action-edit" value={form} onChange={set} />
      <div className="grid gap-3 sm:col-span-2 sm:grid-cols-2" title={locked ? WINDOW_LOCKED : undefined} data-testid={locked ? 'window-locked' : undefined}>
        <DateInput id="action-edit-window-start" label="Verify from" value={form.windowStart} disabled={locked} onChange={(windowStart) => set({ windowStart })} />
        <DateInput id="action-edit-window-end" label="Verify until" value={form.windowEnd} disabled={locked} onChange={(windowEnd) => set({ windowEnd })} />
      </div>
    </FormPart>
  );
}

/**
 * Edit of an action's plan (A-8; P03 D9) in a dialog: Action (title, owner, recommendation, due) and Verification plan
 * (method, verifier, window — fixed once done, the reason on hover). Only changed fields are sent, with If-Match = the
 * version on screen; Save says why it is disabled.
 */
export function ActionEditDialog({ action, onClose }: { action: RcaActionView; onClose: () => void }) {
  const { timezone } = useRcaFormat();
  const update = useUpdateRcaAction();
  const [form, setForm] = useState<ActionEditForm>(() => actionEditFormOf(action, timezone));
  const set = (patch: Partial<ActionEditForm>) => setForm((current) => ({ ...current, ...patch }));
  const body = buildActionEditPatch(form, action, timezone);
  const changed = Object.keys(body).length > 0;
  useUnsavedChangesGuard(changed);
  const reasonId = useId();
  const reason = saveActionBlockedReason(form, changed);
  const save = async () => {
    if (await update.submit({ action, body }).catch(() => null)) onClose();
  };
  const footer = (
    <>
      <DisabledReason id={reasonId} reason={reason} />
      <Button type="button" variant="secondary" onClick={onClose}>
        Cancel
      </Button>
      <Button type="button" disabled={reason !== null || update.isPending} aria-describedby={reason ? reasonId : undefined} onClick={() => void save()} data-testid="save-action-edit">
        Save changes
      </Button>
    </>
  );
  return (
    <DialogShell open onOpenChange={(open) => (open ? undefined : onClose())} size="md" title="Edit action" subtitle={action.title} footer={footer} testId="action-edit-form">
      <fieldset className="min-w-0 space-y-4" disabled={update.isPending}>
        <ActionPart form={form} set={set} />
        <PlanPart form={form} set={set} locked={action.verificationWindowLocked} />
        {update.error ? <RcaErrorAlert error={update.error} /> : null}
      </fieldset>
    </DialogShell>
  );
}
