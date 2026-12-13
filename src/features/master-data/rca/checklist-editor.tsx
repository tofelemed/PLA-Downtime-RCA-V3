import type { FormEvent, ReactNode } from 'react';
import { Input } from '@/features/ux-kit/controls/input';
import { Label } from '@/components/ui/label';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { Section } from '@/features/ux-kit/page-layout';
import { nameWithFollowingCode, needsTypedCode, TYPE_CODE_HINT } from '@/features/ux-kit/format/gateway-code';
import type { VerificationChecklistView } from '../api/master-data-types';
import { VERIFICATION_CHECKLISTS } from '../api/record-resource';
import { FormActions } from '../components/form-actions';
import { TextField } from '../components/text-field';
import { useRecordBack } from '../hooks/use-record-back';
import { useRecordEditor } from '../hooks/use-record-editor';
import { requiredText, textOrNull } from '../model/field-errors';
import { ChecklistFacts } from './checklist-facts';
import { ChecklistItemsEditor } from './checklist-items-editor';
import { checklistDetailsHelp, checklistItemsHelp } from './rca-library-help';
import { RcaRecordBand } from './rca-record-band';

const CHECKLISTS_LIST = { to: '/master-data/rca/checklists', label: 'Verification checklists' };
const checklistPath = (id: string) => `/master-data/rca/checklists/${id}`;
/** Why the badge color is not offered (page 54 Ask 54.3, design system D3). */
const COLOR_REASON = 'Colors come from the Traverse design system.';

interface ChecklistDraft {
  code: string;
  name: string;
  description: string;
  items: string[];
}

/** The body no longer carries a color (Ask 54.3): a stored value stays as it is, an empty one is never sent as a default. */
interface ChecklistBody {
  code: string;
  name: string;
  description: string | null;
  items: string[];
}

const draftOf = (checklist: VerificationChecklistView | null): ChecklistDraft => ({
  code: checklist?.code ?? '',
  name: checklist?.name ?? '',
  description: checklist?.description ?? '',
  items: checklist?.items ?? [],
});

const bodyOf = (draft: ChecklistDraft): ChecklistBody => ({
  code: draft.code.trim(),
  name: draft.name.trim(),
  description: textOrNull(draft.description),
  items: draft.items,
});

/** The "Badge color" field, disabled with its reason beside it. */
function BadgeColorField() {
  return (
    <div className="space-y-1.5">
      <Label htmlFor="color">Badge color</Label>
      <Input id="color" disabled value="" placeholder="Not offered" aria-describedby="color-reason" className="sm:w-48" />
      <DisabledReason id="color-reason" reason={COLOR_REASON} />
    </div>
  );
}

export interface ChecklistEditorProps {
  checklist: VerificationChecklistView | null;
  canWrite: boolean;
  /** the Details card's head (status badge, Retire / Restore) */
  detailsHead?: ReactNode;
}

/** Readers and retired checklists: the Details card with the facts (and the retired lock line). */
function ChecklistReadOnly({ checklist, detailsHead }: { checklist: VerificationChecklistView; detailsHead?: ReactNode }) {
  return (
    <Section framed title="Details" help={checklistDetailsHelp()} actions={detailsHead}>
      {!checklist.isActive && <p className="text-sm text-muted-foreground">Retired checklists cannot be changed; restore it to change it.</p>}
      <ChecklistFacts checklist={checklist} />
    </Section>
  );
}

/**
 * The checklist as one form in two framed cards, "Details" and "Items", with one foot (page 54 rulings 14, 15, 17);
 * readers and retired checklists read the facts.
 */
export function ChecklistEditor({ checklist, canWrite, detailsHead }: ChecklistEditorProps) {
  const back = useRecordBack(CHECKLISTS_LIST, []);
  const readOnly = !canWrite || checklist?.isActive === false;
  const editor = useRecordEditor<ChecklistDraft, VerificationChecklistView, ChecklistBody, ChecklistBody>({
    source: VERIFICATION_CHECKLISTS,
    record: checklist,
    initial: draftOf(checklist),
    validate: (draft) => ({ code: requiredText(draft.code, 'Code'), name: requiredText(draft.name, 'Name') }),
    toCreate: bodyOf,
    toChange: bodyOf,
    kind: 'Checklist',
    detailPath: checklistPath,
    list: CHECKLISTS_LIST,
  });
  const { draft, errors, patch } = editor;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void editor.save();
  };
  const band = checklist && <RcaRecordBand source={VERIFICATION_CHECKLISTS} label="Checklist" current={checklist} pathOf={checklistPath} dirty={editor.dirty} />;
  if (readOnly && checklist) {
    return (
      <>
        {band}
        <ChecklistReadOnly checklist={checklist} detailsHead={detailsHead} />
      </>
    );
  }
  return (
    <>
      {band}
      <form onSubmit={submit} className="space-y-6" noValidate aria-label={checklist ? 'Edit checklist' : 'Create checklist'}>
        {editor.alert}
        <Section framed title="Details" help={checklistDetailsHelp()} actions={detailsHead}>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField id="name" label="Name" value={draft.name} onChange={(name) => patch(checklist ? { name } : nameWithFollowingCode(draft, name))} error={errors.name} required />
            <TextField id="code" label="Code" value={draft.code} onChange={(code) => patch({ code })} error={errors.code} hint={checklist ? 'Unique, e.g. VC-BEARING.' : needsTypedCode(draft) ? TYPE_CODE_HINT : 'Proposed from the name; you can change it. Unique, e.g. VC-BEARING.'} required />
          </div>
          <TextField id="description" label="Description" value={draft.description} onChange={(description) => patch({ description })} multiline />
          <BadgeColorField />
        </Section>
        <Section framed title="Items" help={checklistItemsHelp()}>
          <ChecklistItemsEditor items={draft.items} onChange={(items) => patch({ items })} disabled={false} />
        </Section>
        <FormActions isNew={checklist === null} saving={editor.saving} dirty={editor.dirty} cancelTo={back.to} />
        {editor.dialog}
      </form>
    </>
  );
}
