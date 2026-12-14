import { useState } from 'react';
import { hasUnsavedChanges, useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';
import { useChangeCode } from '@/api/v2/queries/codes-admin';
import type { CodeDetailView, CodeLibraryPath } from '@/api/v2/types/codes-admin';
import { Button } from '@/features/ux-kit/controls/button';
import { Input } from '@/features/ux-kit/controls/input';
import { Field } from '@/features/integration-console/components/field';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { FormPart } from '@/features/ux-kit/form-part';
import { useCodesSaveFeedback } from '../hooks/use-codes-save-feedback';
import { changeBodyOf, type CodeForm, formOf, LIBRARIES } from '../model/code-fields';
import { DefaultsPart, DescriptionFields, PositionPart, ValuationPart, type PartProps } from './code-editor-parts';

export interface CodeEditorProps {
  library: CodeLibraryPath;
  code: CodeDetailView;
  /** back to reading the code: after a save, or Cancel */
  onDone: () => void;
}

/** Name, description and (where the library has it) category. */
function CodePart({ form, set, withCategory }: PartProps & { withCategory: boolean }) {
  return (
    <FormPart title="Code" testId="code-part-code">
      <Field id="code-name" label="Name">
        <Input id="code-name" value={form.name} onChange={(event) => set('name')(event.target.value)} />
      </Field>
      <DescriptionFields form={form} set={set} withCategory={withCategory} />
    </FormPart>
  );
}

/** Cancel (grey) then "Save as version n" (the one primary), at the foot's right; Retire is a page action. */
function EditorFoot({ code, onSave, onCancel, saveDisabled }: { code: CodeDetailView; onSave: () => void; onCancel: () => void; saveDisabled: boolean }) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-2 border-t pt-4" data-testid="code-editor-foot">
      <Button variant="secondary" onClick={onCancel} data-testid="code-cancel">
        Cancel
      </Button>
      <Button onClick={onSave} disabled={saveDisabled} data-testid="code-save">
        <span>Save as version {code.version + 1}</span>
      </Button>
    </div>
  );
}

/**
 * Edits a code in titled parts (page 50 ruling 18): every save is its next version (If-Match; 412 when someone else
 * saved first). A save ends in a toast and the page reads the new version again; a refusal is the red alert at the
 * top, the input kept. Cancel returns to reading the code.
 */
export function CodeEditor({ library, code, onDone }: CodeEditorProps) {
  const { canViewMoney } = useCapabilities();
  const spec = LIBRARIES[library];
  const [form, setForm] = useState<CodeForm>(() => formOf(code));
  const change = useChangeCode(library);
  const feedback = useCodesSaveFeedback();
  const set = (key: keyof CodeForm) => (value: string | null) => setForm((current) => ({ ...current, [key]: value ?? '' }));
  const save = () =>
    feedback
      .run(() => change.submit({ code, body: changeBodyOf(spec, form) }), `${code.code} saved as version ${code.version + 1}`)
      .then(onDone)
      .catch(() => undefined);
  const { confirmLeave } = useUnsavedChangesGuard(hasUnsavedChanges(form, formOf(code), [change.isPending]));
  const cancel = async () => {
    if (await confirmLeave()) onDone();
  };
  return (
    <div className="space-y-4" data-testid="code-editor">
      {feedback.alert}
      <CodePart form={form} set={set} withCategory={spec.fields.includes('category')} />
      {spec.fields.includes('defaults') && <DefaultsPart form={form} set={set} />}
      {spec.fields.includes('valuation') && canViewMoney && <ValuationPart code={code} />}
      <PositionPart library={library} code={code} />
      <EditorFoot code={code} onSave={save} onCancel={() => void cancel()} saveDisabled={change.isPending || form.name.trim() === ''} />
    </div>
  );
}
