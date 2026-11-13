import type { ReactNode } from 'react';
import { useRcaEvidenceOptions } from '@/api/v2/queries/rca-cases';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { DateInput, DateTimeInput } from '@/features/ux-kit/date-inputs';
import { FormPart } from '@/features/ux-kit/form-part';
import { OwnerSelect } from '../../actions/owner-select';
import { useAssetOptions } from '../../use-asset-options';
import { EVIDENCE_TYPES, FIVE_P, SEVERITIES, type EvidenceForm } from '../../model/evidence-form';
import { useRcaFormat } from '../../use-rca-format';
import { AreaField, ChoiceField, optionsOf, TextField, type ChoiceOption } from '../components/form-controls';
import { EVIDENCE_REQUEST_LABELS as REQ } from '../../model/evidence-request-labels';

export interface EvidenceFieldsProps {
  form: EvidenceForm;
  onChange: (patch: Partial<EvidenceForm>) => void;
}

/** The title's validation message once the field was left with it empty. */
export const TITLE_REQUIRED = 'Enter a title.';

/** A field across both columns of its part (the part's grid has two columns from 640 px). */
const Wide = ({ children }: { children: ReactNode }) => <div className="min-w-0 sm:col-span-2">{children}</div>;

export interface EvidenceDetailsFieldsProps extends EvidenceFieldsProps {
  /** the title field was left once: an empty title shows its message */
  titleTouched?: boolean;
  onTitleBlur?: () => void;
}

/** Part "Details": title, type, source, description and when / where it was observed (plant-format date and time). */
export function EvidenceDetailsFields({ form, onChange, titleTouched = false, onTitleBlur }: EvidenceDetailsFieldsProps) {
  const { timezone } = useRcaFormat();
  const assets = useAssetOptions();
  const titleError = titleTouched && form.title.trim() === '' ? TITLE_REQUIRED : null;
  return (
    <FormPart title="Details">
      <Wide>
        <TextField id="ev-title" label="Title" value={form.title} maxLength={255} required error={titleError} onBlur={onTitleBlur} onChange={(title) => onChange({ title })} />
      </Wide>
      <ChoiceField id="ev-type" label="Type" value={form.type} options={optionsOf(EVIDENCE_TYPES)} onChange={(type) => onChange({ type })} />
      <TextField id="ev-source" label="Source (tag, document, photo reference)" value={form.source} maxLength={500} onChange={(source) => onChange({ source })} />
      <Wide>
        <AreaField id="ev-description" label="Description" value={form.description} maxLength={4000} onChange={(description) => onChange({ description })} />
      </Wide>
      <DateTimeInput compact label="Observed at" value={form.occurredAt} timeZone={timezone} onChange={(occurredAt) => onChange({ occurredAt })} />
      <ChoiceField id="ev-asset" label="Related asset" value={form.assetId} options={assets} allowNone="No asset" onChange={(assetId) => onChange({ assetId })} />
    </FormPart>
  );
}

const VERIFIED_HINT_ID = 'ev-verified-hint';

/** The verified flag; who verified it and when are stamped by the server on save. */
function VerifiedField({ checked, onChange }: { checked: boolean; onChange: (verified: boolean) => void }) {
  return (
    <div className="space-y-1 self-end">
      <div className="flex h-9 items-center gap-2">
        <Checkbox id="ev-verified" checked={checked} aria-describedby={VERIFIED_HINT_ID} onCheckedChange={(value) => onChange(value === true)} />
        <Label htmlFor="ev-verified">Verified</Label>
      </div>
      <p id={VERIFIED_HINT_ID} className="text-xs text-muted-foreground">
        Who verified it and when are recorded on save.
      </p>
    </div>
  );
}

/** Part "Classification": 5P, severity, category, location, tags and the verified flag. */
export function EvidenceClassificationFields({ form, onChange }: EvidenceFieldsProps) {
  const options = useRcaEvidenceOptions();
  const categories = optionsOf(options.data?.categories ?? []);
  const locations = optionsOf(options.data?.locations ?? []);
  const keep = (list: ChoiceOption[], value: string): ChoiceOption[] => (value && !list.some((o) => o.value === value) ? [...list, { value, label: value }] : list);
  return (
    <FormPart title="Classification">
      <ChoiceField id="ev-fivep" label="5P category" value={form.fiveP} options={optionsOf(FIVE_P)} onChange={(fiveP) => onChange({ fiveP })} />
      <ChoiceField id="ev-severity" label="Severity" value={form.severity} options={optionsOf(SEVERITIES)} onChange={(severity) => onChange({ severity })} />
      <ChoiceField id="ev-category" label="Category" value={form.category} options={keep(categories, form.category)} allowNone="No category" onChange={(category) => onChange({ category })} />
      <ChoiceField id="ev-location" label="Location" value={form.location} options={keep(locations, form.location)} allowNone="No location" onChange={(location) => onChange({ location })} />
      <TextField id="ev-tags" label="Tags (comma separated)" value={form.tags} onChange={(tags) => onChange({ tags })} />
      <VerifiedField checked={form.verified} onChange={(verified) => onChange({ verified })} />
    </FormPart>
  );
}

/**
 * Part "Evidence request": who has to bring what by when (a plant member) — not a Task Management task. The due day is
 * the plant-format date field and reads "Request due" as on the list (ruling 22).
 */
export function EvidenceTaskFields({ form, onChange }: EvidenceFieldsProps) {
  return (
    <FormPart title={REQ.section}>
      <Wide>
        <AreaField id="ev-task" label={REQ.request} value={form.task} maxLength={2000} onChange={(task) => onChange({ task })} />
      </Wide>
      <OwnerSelect id="ev-task-assignee" label={REQ.requestedFrom} noneLabel="Not assigned" value={form.taskAssigneeId} onChange={(taskAssigneeId) => onChange({ taskAssigneeId })} />
      <DateInput id="ev-task-due" label={REQ.due} compact value={form.taskDueDate} onChange={(taskDueDate) => onChange({ taskDueDate })} />
      <ChoiceField
        id="ev-task-status"
        label={REQ.status}
        value={form.taskStatus}
        options={[
          { value: 'pending', label: 'Pending' },
          { value: 'completed', label: 'Done' },
        ]}
        onChange={(value) => onChange({ taskStatus: value === 'completed' ? 'completed' : 'pending' })}
      />
    </FormPart>
  );
}
