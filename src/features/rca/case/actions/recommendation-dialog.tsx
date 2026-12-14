import { useId, useState } from 'react';
import type { RcaRecommendationItem } from '@/api/v2/types/rca';
import { Textarea } from '@/components/ui/textarea';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';
import { Button } from '@/features/ux-kit/controls/button';
import { DialogShell } from '@/features/ux-kit/controls/dialog-shell';
import { Input } from '@/features/ux-kit/controls/input';
import { DateInput } from '@/features/ux-kit/date-inputs';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { FormField } from '@/features/ux-kit/form-field';
import { FORM_SELECT_CLASS, FormPart } from '@/features/ux-kit/form-part';
import { REPORTING_CURRENCY } from '@/features/ux-kit/format/money-format';
import { useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';
import { NativeChoice } from '../../actions/native-choice';
import { OwnerSelect } from '../../actions/owner-select';
import { newItemId } from '../../model/rca-form';
import {
  COST_INVALID,
  EMPTY_RECOMMENDATION_FORM,
  isCostValid,
  PRIORITY_NOT_SET,
  RECOMMENDATION_PRIORITIES,
  RECOMMENDATION_STATUS_OPTIONS,
  recommendationBlockedReason,
  recommendationFormOf,
  recommendationItemOf,
  storedRecommendations,
  type RecommendationForm,
} from '../../model/recommendation-form';
import { useRcaFormat } from '../../use-rca-format';
import { useCaseWorkspace } from '../case-context';
import { useCasePatch } from '../use-case-patch';

const PRIORITY_OPTIONS: Array<[string, string]> = [['', PRIORITY_NOT_SET], ...RECOMMENDATION_PRIORITIES.map((value): [string, string] => [value, value])];
const STATUS_OPTIONS = RECOMMENDATION_STATUS_OPTIONS.map(({ value, label }): [string, string] => [value, label]);

interface FieldsProps {
  form: RecommendationForm;
  onChange: (patch: Partial<RecommendationForm>) => void;
}

/** The seven fields in two titled parts; the estimated cost reads USD (owner decision 9), no hint under any field. */
function RecommendationFields({ form, onChange }: FieldsProps) {
  return (
    <>
      <FormPart title="Recommendation">
        <FormField id="rec-title" label="Title" required className="sm:col-span-2">
          <Input id="rec-title" value={form.title} maxLength={255} required onChange={(e) => onChange({ title: e.target.value })} />
        </FormField>
        <FormField id="rec-description" label="Description" className="sm:col-span-2">
          <Textarea id="rec-description" rows={3} value={form.description} maxLength={4000} onChange={(e) => onChange({ description: e.target.value })} />
        </FormField>
      </FormPart>
      <FormPart title="Plan">
        <NativeChoice id="rec-priority" label="Priority" value={form.priority} options={PRIORITY_OPTIONS} onChange={(priority) => onChange({ priority })} />
        <NativeChoice id="rec-status" label="Status" value={form.status} options={STATUS_OPTIONS} onChange={(status) => onChange({ status })} />
        <OwnerSelect id="rec-owner" selectClass={FORM_SELECT_CLASS} value={form.ownerId} onChange={(ownerId) => onChange({ ownerId })} />
        <DateInput id="rec-due" label="Due" value={form.dueDate} onChange={(dueDate) => onChange({ dueDate })} />
        <FormField id="rec-cost" label={`Estimated cost (${REPORTING_CURRENCY})`} error={isCostValid(form.estimatedCost) ? null : COST_INVALID}>
          <Input id="rec-cost" inputMode="decimal" value={form.estimatedCost} onChange={(e) => onChange({ estimatedCost: e.target.value })} />
        </FormField>
      </FormPart>
    </>
  );
}

function DeleteRecommendation({ onConfirm }: { onConfirm: () => Promise<void> }) {
  return (
    <ConfirmDialog
      trigger={
        <Button type="button" variant="secondary" className="mr-auto" data-testid="delete-recommendation">
          Delete
        </Button>
      }
      title="Delete this recommendation?"
      description="Tasks already created stay in Task Management."
      confirmLabel="Delete recommendation"
      destructive
      onConfirm={onConfirm}
    />
  );
}

interface FootProps {
  form: RecommendationForm;
  editing: boolean;
  busy: boolean;
  onCancel: () => void;
  onSave: () => void;
  remove?: () => Promise<void>;
}

/** Delete at the start (a stored recommendation); Cancel, then Save saying why it is disabled. */
function Foot({ form, editing, busy, onCancel, onSave, remove }: FootProps) {
  const reasonId = useId();
  const reason = recommendationBlockedReason(form);
  return (
    <>
      {remove && <DeleteRecommendation onConfirm={remove} />}
      <DisabledReason id={reasonId} reason={reason} />
      <Button type="button" variant="secondary" onClick={onCancel}>
        Cancel
      </Button>
      <Button type="button" disabled={reason !== null || busy} aria-describedby={reason ? reasonId : undefined} onClick={onSave} data-testid="save-recommendation">
        {editing ? 'Save recommendation' : 'Add recommendation'}
      </Button>
    </>
  );
}

export interface RecommendationDialogProps {
  /** the stored recommendation to edit; absent = a new one */
  existing?: RcaRecommendationItem;
  onClose: () => void;
}

/**
 * Add or edit one recommendation of the investigation (P03 D10): a dialog with the same seven fields, checks and PATCH of
 * the case's recommendations as the former page; Delete for a stored one; the unsaved-changes guard while it is open.
 */
export function RecommendationDialog({ existing, onClose }: RecommendationDialogProps) {
  const { rca } = useCaseWorkspace();
  const { timezone } = useRcaFormat();
  const patch = useCasePatch();
  const [initial] = useState<RecommendationForm>(() => (existing ? recommendationFormOf(existing, timezone) : EMPTY_RECOMMENDATION_FORM));
  const [form, setForm] = useState<RecommendationForm>(initial);
  useUnsavedChangesGuard(JSON.stringify(form) !== JSON.stringify(initial));
  const save = async () => {
    const item = recommendationItemOf(form, existing?.id ?? newItemId('rec', rca.recommendations), timezone);
    const recommendations = existing ? rca.recommendations.map((row) => (row.id === item.id ? item : row)) : [...rca.recommendations, item];
    if (await patch.save({ recommendations: storedRecommendations(recommendations) }).catch(() => null)) onClose();
  };
  const remove = async () => {
    await patch.save({ recommendations: storedRecommendations(rca.recommendations.filter((row) => row.id !== existing?.id)) });
    onClose();
  };
  const onChange = (next: Partial<RecommendationForm>) => setForm((current) => ({ ...current, ...next }));
  return (
    <DialogShell
      open
      onOpenChange={(open) => (open ? undefined : onClose())}
      size="md"
      title={existing ? 'Edit recommendation' : 'Add recommendation'}
      subtitle={existing?.title}
      testId="recommendation-form"
      footer={<Foot form={form} editing={Boolean(existing)} busy={patch.isPending} onCancel={onClose} onSave={() => void save()} remove={existing ? remove : undefined} />}
    >
      <div className="space-y-4">
        <RecommendationFields form={form} onChange={onChange} />
        {patch.error ? <FriendlyErrorAlert error={patch.error} /> : null}
      </div>
    </DialogShell>
  );
}
