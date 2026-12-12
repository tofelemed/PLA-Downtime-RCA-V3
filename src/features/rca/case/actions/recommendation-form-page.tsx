import { useId, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { Button } from '@/features/ux-kit/controls/button';
import { Input } from '@/features/ux-kit/controls/input';
import { Textarea } from '@/components/ui/textarea';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';
import { DateInput } from '@/features/ux-kit/date-inputs';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { FormField } from '@/features/ux-kit/form-field';
import { FORM_SELECT_CLASS, FormPart } from '@/features/ux-kit/form-part';
import { useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';
import { ActionIcon } from '@/lib/icons';
import { NativeChoice } from '../../actions/native-choice';
import { OwnerSelect } from '../../actions/owner-select';
import { newItemId } from '../../model/rca-form';
import {
  COST_INVALID,
  EMPTY_RECOMMENDATION_FORM,
  isCostValid,
  recommendationBlockedReason,
  recommendationFormOf,
  recommendationItemOf,
  storedRecommendations,
  PRIORITY_NOT_SET,
  RECOMMENDATION_PRIORITIES,
  RECOMMENDATION_STATUS_OPTIONS,
  type RecommendationForm,
} from '../../model/recommendation-form';
import { useRcaFormat } from '../../use-rca-format';
import { useCaseWorkspace } from '../case-context';
import { CaseCard } from '../components/case-card';
import { FormFooter } from '../components/form-controls';
import { useCasePatch } from '../use-case-patch';

const PRIORITY_OPTIONS: Array<[string, string]> = [['', PRIORITY_NOT_SET], ...RECOMMENDATION_PRIORITIES.map((value): [string, string] => [value, value])];
const STATUS_OPTIONS = RECOMMENDATION_STATUS_OPTIONS.map(({ value, label }): [string, string] => [value, label]);
const COST_HINT = 'No currency is recorded with it.';

interface PartProps {
  form: RecommendationForm;
  onChange: (patch: Partial<RecommendationForm>) => void;
}

function RecommendationPart({ form, onChange }: PartProps) {
  return (
    <FormPart title="Recommendation">
      <FormField id="rec-title" label="Title" required className="sm:col-span-2">
        <Input id="rec-title" value={form.title} maxLength={255} required onChange={(e) => onChange({ title: e.target.value })} />
      </FormField>
      <FormField id="rec-description" label="Description" className="sm:col-span-2">
        <Textarea id="rec-description" rows={3} value={form.description} maxLength={4000} onChange={(e) => onChange({ description: e.target.value })} />
      </FormField>
    </FormPart>
  );
}

/** Priority, status, owner, due day and the estimated cost (Ask 7: no currency is recorded with it). */
function PlanPart({ form, onChange }: PartProps) {
  return (
    <FormPart title="Plan">
      <NativeChoice id="rec-priority" label="Priority" value={form.priority} options={PRIORITY_OPTIONS} onChange={(priority) => onChange({ priority })} />
      <NativeChoice id="rec-status" label="Status" value={form.status} options={STATUS_OPTIONS} onChange={(status) => onChange({ status })} />
      <OwnerSelect id="rec-owner" selectClass={FORM_SELECT_CLASS} value={form.ownerId} onChange={(ownerId) => onChange({ ownerId })} />
      <DateInput id="rec-due" label="Due" value={form.dueDate} onChange={(dueDate) => onChange({ dueDate })} />
      <FormField id="rec-cost" label="Estimated cost" hint={COST_HINT} error={isCostValid(form.estimatedCost) ? null : COST_INVALID}>
        <Input id="rec-cost" value={form.estimatedCost} placeholder="e.g. 1250.50" onChange={(e) => onChange({ estimatedCost: e.target.value })} />
      </FormField>
    </FormPart>
  );
}

function DeleteRecommendation({ onConfirm }: { onConfirm: () => Promise<void> }) {
  return (
    <ConfirmDialog
      trigger={
        <Button type="button" size="sm" variant="outline" className="text-destructive hover:text-destructive">
          <ActionIcon.delete aria-hidden="true" className="mr-1 h-4 w-4" />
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
  /** Delete at the footer's start, for a stored recommendation */
  remove?: () => Promise<void>;
}

/** Delete at the start; then why Save is disabled, Cancel and Save (owner rule: disabled buttons say why). */
function Foot({ form, editing, busy, onCancel, remove }: FootProps) {
  const reasonId = useId();
  const reason = recommendationBlockedReason(form);
  return (
    <FormFooter start={remove ? <DeleteRecommendation onConfirm={remove} /> : null}>
      <DisabledReason id={reasonId} reason={reason} />
      <Button type="button" size="sm" variant="outline" onClick={onCancel}>
        Cancel
      </Button>
      <Button type="submit" size="sm" disabled={reason !== null || busy} aria-describedby={reason ? reasonId : undefined} data-testid="save-recommendation">
        {editing ? 'Save recommendation' : 'Add recommendation'}
      </Button>
    </FormFooter>
  );
}

/**
 * `/rca/:caseId/actions/recommendations/new` and `…/:recommendationId/edit` (page 19 ruling 38): titled parts
 * Recommendation and Plan with 40 px controls, "Due" as in the table, Delete at the footer's start, and Save saying why
 * it is disabled. Every field, its checks and the unsaved-changes guard are kept.
 */
export function RecommendationFormPage() {
  const { rca, readOnly, basePath } = useCaseWorkspace();
  const { timezone } = useRcaFormat();
  const { recommendationId } = useParams();
  const navigate = useNavigate();
  const patch = useCasePatch();
  const existing = recommendationId ? rca.recommendations.find((row) => row.id === recommendationId) : undefined;
  const [initial] = useState<RecommendationForm>(() => (existing ? recommendationFormOf(existing, timezone) : EMPTY_RECOMMENDATION_FORM));
  const [form, setForm] = useState<RecommendationForm>(initial);
  useUnsavedChangesGuard(JSON.stringify(form) !== JSON.stringify(initial));
  const back = () => navigate(`${basePath}/actions`);
  if (readOnly || (recommendationId && !existing)) return <Navigate to={`${basePath}/actions`} replace />;
  const save = async () => {
    const item = recommendationItemOf(form, existing?.id ?? newItemId('rec', rca.recommendations), timezone);
    const recommendations = existing ? rca.recommendations.map((row) => (row.id === item.id ? item : row)) : [...rca.recommendations, item];
    if (await patch.save({ recommendations: storedRecommendations(recommendations) }).catch(() => null)) back();
  };
  const remove = async () => {
    await patch.save({ recommendations: storedRecommendations(rca.recommendations.filter((row) => row.id !== existing?.id)) });
    back();
  };
  const onChange = (next: Partial<RecommendationForm>) => setForm((current) => ({ ...current, ...next }));
  return (
    <CaseCard title={existing ? `Edit recommendation: ${existing.title}` : 'Add recommendation'} testId="recommendation-form">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <RecommendationPart form={form} onChange={onChange} />
        <PlanPart form={form} onChange={onChange} />
        {patch.error ? <FriendlyErrorAlert error={patch.error} /> : null}
        <Foot form={form} editing={Boolean(existing)} busy={patch.isPending} onCancel={back} remove={existing ? remove : undefined} />
      </form>
    </CaseCard>
  );
}
