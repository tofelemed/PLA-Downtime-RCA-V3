import { Input } from '@/features/ux-kit/controls/input';
import { Textarea } from '@/components/ui/textarea';
import { DateInput } from '@/features/ux-kit/date-inputs';
import { FormField } from '@/features/ux-kit/form-field';
import { FormPart } from '@/features/ux-kit/form-part';
import { ConsequenceSelect, PrioritySelect } from '../cases/status-fields';
import { UnitSelect } from '../cases/unit-select';
import type { RcaCaseForm } from '../model/rca-form';
import { TemplateSelect } from './template-select';

export interface NewCaseFieldsProps {
  form: RcaCaseForm;
  onChange: (patch: Partial<RcaCaseForm>) => void;
  /** the unit is fixed by the event being investigated */
  unitLocked?: boolean;
}

/**
 * Fields of a new case in titled parts (page 20 rulings 6, 17; Ask 1): Problem (title, required and marked; problem
 * statement), Scope (unit unless the event fixes it, priority, target close date, consequence class) and Starting point
 * (template). Ids, labels, placeholders and defaults as before. The wrapper takes the rule above it when it follows
 * another part (event mode), like a part itself.
 */
export function NewCaseFields({ form, onChange, unitLocked = false }: NewCaseFieldsProps) {
  return (
    <div className="space-y-4 border-t pt-4 first:border-t-0 first:pt-0" data-testid="new-case-fields">
      <FormPart title="Problem">
        <FormField id="case-title" label="Title" required className="sm:col-span-2">
          <Input
            id="case-title"
            value={form.title}
            maxLength={255}
            required
            placeholder="Brief description of the issue"
            onChange={(e) => onChange({ title: e.target.value })}
          />
        </FormField>
        <FormField id="case-description" label="Problem statement" className="sm:col-span-2">
          <Textarea id="case-description" value={form.description} placeholder="What happened, where and when" onChange={(e) => onChange({ description: e.target.value })} />
        </FormField>
      </FormPart>
      <FormPart title="Scope">
        {unitLocked ? null : <UnitSelect id="case-unit" value={form.unitId} onChange={(unitId) => onChange({ unitId })} />}
        <PrioritySelect id="case-priority" value={form.priority} onChange={(priority) => onChange({ priority })} />
        <DateInput id="case-target" label="Target close date" value={form.targetCloseDate} onChange={(targetCloseDate) => onChange({ targetCloseDate })} />
        <ConsequenceSelect id="case-consequence" value={form.consequenceClass} onChange={(consequenceClass) => onChange({ consequenceClass })} />
      </FormPart>
      <FormPart title="Starting point (optional)">
        <TemplateSelect value={form.templateId} onChange={(templateId) => onChange({ templateId })} />
      </FormPart>
    </div>
  );
}
