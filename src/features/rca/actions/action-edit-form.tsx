import { useId, useState } from 'react';
import { useUpdateRcaAction } from '@/api/v2/queries/rca-commands';
import type { RcaActionView } from '@/api/v2/types/rca';
import { Button } from '@/features/ux-kit/controls/button';
import { Input } from '@/features/ux-kit/controls/input';
import { DateInput } from '@/features/ux-kit/date-inputs';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { FormField } from '@/features/ux-kit/form-field';
import { FORM_SELECT_CLASS, FormPart } from '@/features/ux-kit/form-part';
import { useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';
import { RcaErrorAlert } from '../components/rca-error-alert';
import { actionEditFormOf, buildActionEditPatch, type ActionEditForm as Form } from '../model/action-edit';
import { ACTION_TITLE_MISSING, saveActionBlockedReason } from '../model/action-form-reasons';
import { useRcaFormat } from '../use-rca-format';
import { useOptionalCaseWorkspace } from '../case/case-context';
import { OwnerSelect } from './owner-select';
import { RecommendationSelect } from './recommendation-select';
import { VerificationPlanFields } from './verification-plan-fields';
import { FormFooter } from '../case/components/form-controls';

const WINDOW_LOCKED = 'The verification window is fixed once the action is done; reopen the action to change it.';

interface PartProps {
  prefix: string;
  form: Form;
  set: (patch: Partial<Form>) => void;
}

/** Verify from / until; read-only with the reason once the action is done (server 409 VERIFICATION_WINDOW_LOCKED). */
function WindowFields({ prefix, form, set, locked }: PartProps & { locked: boolean }) {
  return (
    <>
      <DateInput id={`${prefix}-window-start`} label="Verify from" value={form.windowStart} disabled={locked} onChange={(windowStart) => set({ windowStart })} />
      <DateInput id={`${prefix}-window-end`} label="Verify until" value={form.windowEnd} disabled={locked} onChange={(windowEnd) => set({ windowEnd })} />
      {locked && (
        <p className="text-xs text-muted-foreground sm:col-span-2" data-testid="window-locked">
          {WINDOW_LOCKED}
        </p>
      )}
    </>
  );
}

function ActionPart({ prefix, form, set }: PartProps) {
  const recommendations = useOptionalCaseWorkspace()?.rca.recommendations ?? [];
  return (
    <FormPart title="Action">
      <FormField id={`${prefix}-title`} label="Action" required error={form.title.trim() === '' ? ACTION_TITLE_MISSING : null}>
        <Input id={`${prefix}-title`} value={form.title} maxLength={255} onChange={(e) => set({ title: e.target.value })} />
      </FormField>
      <OwnerSelect id={`${prefix}-owner`} selectClass={FORM_SELECT_CLASS} value={form.ownerId} onChange={(ownerId) => set({ ownerId })} />
      {(recommendations.length > 0 || form.recommendationId) && (
        <RecommendationSelect id={`${prefix}-recommendation`} value={form.recommendationId} recommendations={recommendations} onChange={(recommendationId) => set({ recommendationId })} />
      )}
      <DateInput id={`${prefix}-due`} label="Due" value={form.dueDate} onChange={(dueDate) => set({ dueDate })} />
    </FormPart>
  );
}

export interface ActionEditFormProps {
  action: RcaActionView;
  onDone: () => void;
}

/**
 * Edits the planning of an action (A-8; page 19 ruling 37) in the add form's parts: Action (title, owner, implemented
 * recommendation, due day) and Verification plan (method, verifier, window, fixed once done) — the fields the update DTO
 * accepts. Only changed fields are sent, with If-Match = the version on screen. "Save changes" says why it is disabled.
 */
export function ActionEditForm({ action, onDone }: ActionEditFormProps) {
  const { timezone } = useRcaFormat();
  const update = useUpdateRcaAction();
  const [form, setForm] = useState<Form>(() => actionEditFormOf(action, timezone));
  const set = (patch: Partial<Form>) => setForm((current) => ({ ...current, ...patch }));
  const body = buildActionEditPatch(form, action, timezone);
  const changed = Object.keys(body).length > 0;
  useUnsavedChangesGuard(changed);
  const reasonId = useId();
  const prefix = `action-edit-${action.id}`;
  const reason = saveActionBlockedReason(form, changed);
  const save = async () => {
    const saved = await update.submit({ action, body }).catch(() => null);
    if (saved) onDone();
  };
  return (
    <fieldset className="min-w-0 space-y-4 rounded-md border p-3" disabled={update.isPending} data-testid="action-edit-form">
      <legend className="px-1 text-sm font-semibold text-heading">Edit action</legend>
      <ActionPart prefix={prefix} form={form} set={set} />
      <FormPart title="Verification plan">
        <VerificationPlanFields idPrefix={prefix} value={form} onChange={set} />
        <WindowFields prefix={prefix} form={form} set={set} locked={action.verificationWindowLocked} />
      </FormPart>
      {update.error ? <RcaErrorAlert error={update.error} /> : null}
      <FormFooter>
        <DisabledReason id={reasonId} reason={reason} />
        <Button size="sm" variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button size="sm" disabled={reason !== null} aria-describedby={reason ? reasonId : undefined} onClick={() => void save()} data-testid="save-action-edit">
          Save changes
        </Button>
      </FormFooter>
    </fieldset>
  );
}
