import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { DateInput } from '@/features/ux-kit/date-inputs';
import { FormField } from '@/features/ux-kit/form-field';
import { FormPart } from '@/features/ux-kit/form-part';
import { ConsequenceSelect, PrioritySelect } from '../../cases/status-fields';
import { UnitSelect } from '../../cases/unit-select';
import type { RcaCaseForm } from '../../model/rca-form';
import { CHARTER_HINT, ROOT_CAUSE_HINT } from '../definition/definition-info';
import { DefinitionReadView } from '../definition/definition-read-view';

export interface DefinitionFieldsProps {
  form: RcaCaseForm;
  onChange: (patch: Partial<RcaCaseForm>) => void;
  /** values as text (closed investigation, a reader, or a draft not restored yet) */
  readOnly: boolean;
  /** inputs kept but disabled (a save is running) */
  disabled?: boolean;
}

interface TextAreaProps {
  id: string;
  label: string;
  value: string;
  hint?: string;
  onChange: (value: string) => void;
}

/** A long text across both columns of its part, its hint under it (ruling 9: was an ⓘ beside the label). */
function TextArea({ id, label, value, hint, onChange }: TextAreaProps) {
  return (
    <FormField id={id} label={label} hint={hint} className="sm:col-span-2">
      <Textarea id={id} rows={3} value={value} onChange={(e) => onChange(e.target.value)} />
    </FormField>
  );
}

/**
 * Title, consequence class, priority, target date, unit, problem, team charter and root cause of the case, in the titled
 * parts "Investigation", "Problem and charter" and "Root cause" (page 19 ruling 16); the target day is typed in the
 * plant format (X23 / X25).
 */
export function DefinitionFields({ form, onChange, readOnly, disabled = false }: DefinitionFieldsProps) {
  if (readOnly) return <DefinitionReadView form={form} />;
  return (
    <fieldset disabled={disabled} className="min-w-0 space-y-4" data-testid="case-editor" data-mode="edit">
      <FormPart title="Investigation">
        <FormField id="edit-title" label="Title" className="sm:col-span-2">
          <Input id="edit-title" value={form.title} maxLength={255} onChange={(e) => onChange({ title: e.target.value })} />
        </FormField>
        <ConsequenceSelect id="edit-consequence" value={form.consequenceClass} onChange={(consequenceClass) => onChange({ consequenceClass })} />
        <PrioritySelect id="edit-priority" value={form.priority} onChange={(priority) => onChange({ priority })} />
        <DateInput id="edit-target" label="Target close date" value={form.targetCloseDate} disabled={disabled} onChange={(targetCloseDate) => onChange({ targetCloseDate })} />
        <UnitSelect id="edit-unit" value={form.unitId} onChange={(unitId) => onChange({ unitId })} />
      </FormPart>
      <FormPart title="Problem and charter">
        <TextArea id="edit-description" label="Problem statement" value={form.description} onChange={(description) => onChange({ description })} />
        <TextArea id="edit-charter" label="Team charter" value={form.teamCharter} hint={CHARTER_HINT} onChange={(teamCharter) => onChange({ teamCharter })} />
      </FormPart>
      <FormPart title="Root cause">
        <TextArea id="edit-root-cause" label="Root cause" value={form.rootCause} hint={ROOT_CAUSE_HINT} onChange={(rootCause) => onChange({ rootCause })} />
      </FormPart>
    </fieldset>
  );
}
