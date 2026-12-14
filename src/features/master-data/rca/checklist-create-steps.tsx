import type { FormStep } from '@/features/ux-kit/step-form';
import type { VerificationChecklistView } from '../api/master-data-types';
import { blockedOf } from '../plant-equipment/create-outcome';
import { STEP_CLASS } from '../plant-equipment/form-fields';
import { RecordFacts } from '../plant-equipment/record-facts';
import type { StepCreate } from '../plant-equipment/use-step-create';
import { ChecklistItemList } from './checklist-facts';
import { ChecklistDescriptionField, ChecklistNameFields } from './checklist-fields';
import type { ChecklistDraft } from './checklist-form-model';
import { ChecklistItemsEditor } from './checklist-items-editor';

type ChecklistCreate = StepCreate<ChecklistDraft, VerificationChecklistView>;

/** The fields each step holds: a step's Next waits for their checks; a refusal sends the form back to the first step with one. */
export const CHECKLIST_STEP_FIELDS: Readonly<Record<string, readonly string[]>> = {
  details: ['name', 'code', 'description'],
  items: ['items'],
};

/** What will be created, as entered. */
function ReviewStep({ draft }: { draft: ChecklistDraft }) {
  return (
    <div className="space-y-4">
      <RecordFacts
        testId="checklist-review"
        facts={[
          { label: 'Name', value: draft.name.trim() },
          { label: 'Code', value: draft.code.trim(), mono: true },
          { label: 'Description', value: draft.description.trim(), wide: true },
        ]}
      />
      <ChecklistItemList items={draft.items} />
    </div>
  );
}

/** New verification checklist (owner 14 Dec 2026): details → items → review. */
export function checklistCreateSteps(form: ChecklistCreate): FormStep[] {
  const anyCheck = Object.values(form.checks).find(Boolean) ?? null;
  const details = (
    <div className={STEP_CLASS}>
      <ChecklistNameFields draft={form.draft} errors={form.errors} onChange={form.patch} isNew />
      <ChecklistDescriptionField draft={form.draft} errors={form.errors} onChange={form.patch} />
    </div>
  );
  const items = (
    <div className="space-y-2">
      <ChecklistItemsEditor items={form.draft.items} onChange={(next) => form.patch({ items: next })} disabled={false} />
      {form.errors.items && <p className="text-sm text-destructive">{form.errors.items}</p>}
    </div>
  );
  return [
    { key: 'details', label: 'Details', content: details, blockedReason: blockedOf(CHECKLIST_STEP_FIELDS.details, form.checks) },
    { key: 'items', label: 'Items', content: items, blockedReason: null },
    { key: 'review', label: 'Review', content: <ReviewStep draft={form.draft} />, blockedReason: anyCheck },
  ];
}
