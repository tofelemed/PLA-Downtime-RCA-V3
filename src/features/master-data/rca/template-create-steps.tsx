import type { FormStep } from '@/features/ux-kit/step-form';
import type { RcaTemplateView, VerificationChecklistView } from '../api/master-data-types';
import { VERIFICATION_CHECKLISTS } from '../api/record-resource';
import { useRecordLookup } from '../api/use-record-queries';
import { blockedOf } from '../plant-equipment/create-outcome';
import { STEP_CLASS } from '../plant-equipment/form-fields';
import { RecordFacts } from '../plant-equipment/record-facts';
import type { StepCreate } from '../plant-equipment/use-step-create';
import { ChecklistPicker } from './checklist-picker';
import { flatten } from './logic-tree-model';
import { LogicTreeEditor } from './logic-tree-editor';
import { TemplateDescriptionField, TemplateNameFields } from './template-fields';
import type { TemplateDraft } from './template-form-model';

type TemplateCreate = StepCreate<TemplateDraft, RcaTemplateView>;

/** The fields each step holds: a step's Next waits for their checks; a refusal sends the form back to the first step with one. */
export const TEMPLATE_STEP_FIELDS: Readonly<Record<string, readonly string[]>> = {
  details: ['name', 'category', 'description'],
  checklists: ['checklistIds'],
  tree: ['logicTree'],
};

/** What will be created, as entered: the checklists by name, the tree by its node count. */
function ReviewStep({ draft }: { draft: TemplateDraft }) {
  const checklists = useRecordLookup<VerificationChecklistView>(VERIFICATION_CHECKLISTS, { status: 'all', sort: 'name' });
  const names = checklists.items.filter((checklist) => draft.checklistIds.includes(checklist.id)).map((checklist) => checklist.name);
  const nodes = flatten(draft.logicTree).length;
  return (
    <RecordFacts
      testId="template-review"
      facts={[
        { label: 'Name', value: draft.name.trim() },
        { label: 'Category', value: draft.category.trim() },
        { label: 'Checklists', value: names.length ? names.join(', ') : 'None' },
        { label: 'Logic tree', value: nodes === 0 ? 'No nodes' : `${nodes} ${nodes === 1 ? 'node' : 'nodes'}` },
        { label: 'Description', value: draft.description.trim(), wide: true },
      ]}
    />
  );
}

/** The logic tree step: the editor and the server's refusal of the tree, if any. */
function TreeStep({ form }: { form: TemplateCreate }) {
  return (
    <div className="space-y-2">
      <LogicTreeEditor tree={form.draft.logicTree} onChange={(logicTree) => form.patch({ logicTree })} editable />
      {form.errors.logicTree && <p className="text-sm text-destructive">{form.errors.logicTree}</p>}
    </div>
  );
}

/** New RCA template (owner 14 Dec 2026): details → checklists → logic tree → review. */
export function templateCreateSteps(form: TemplateCreate): FormStep[] {
  const anyCheck = Object.values(form.checks).find(Boolean) ?? null;
  const fields = { draft: form.draft, errors: form.errors, onChange: form.patch };
  const details = (
    <div className={STEP_CLASS}>
      <TemplateNameFields {...fields} />
      <TemplateDescriptionField {...fields} />
    </div>
  );
  const checklists = (
    <div className="space-y-2">
      <ChecklistPicker value={form.draft.checklistIds} onChange={(checklistIds) => form.patch({ checklistIds })} disabled={false} />
      {form.errors.checklistIds && <p className="text-sm text-destructive">{form.errors.checklistIds}</p>}
    </div>
  );
  return [
    { key: 'details', label: 'Details', content: details, blockedReason: blockedOf(TEMPLATE_STEP_FIELDS.details, form.checks) },
    { key: 'checklists', label: 'Checklists', content: checklists, blockedReason: null },
    { key: 'tree', label: 'Logic tree', content: <TreeStep form={form} />, blockedReason: null },
    { key: 'review', label: 'Review', content: <ReviewStep draft={form.draft} />, blockedReason: anyCheck },
  ];
}
