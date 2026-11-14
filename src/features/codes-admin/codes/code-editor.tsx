import { useState } from 'react';
import { Link } from 'react-router-dom';
import { hasUnsavedChanges, useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';
import { useChangeCode } from '@/api/v2/queries/codes-admin';
import type { CodeDetailView, CodeLibraryPath } from '@/api/v2/types/codes-admin';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field } from '@/features/integration-console/components/field';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { FormPart } from '@/features/ux-kit/form-part';
import { useCodesSaveFeedback } from '../hooks/use-codes-save-feedback';
import { changeBodyOf, type CodeForm, formOf, LIBRARIES } from '../model/code-fields';
import { libraryListPath } from '../model/codes-save-result';
import { DefaultsPart, PositionPart, ReportsPart, ValuationPart, type PartProps } from './code-editor-parts';
import { CodeRetireAction } from './code-retire-action';

export interface CodeEditorProps {
  library: CodeLibraryPath;
  code: CodeDetailView;
}

/** Name, description and (where the library has it) category. */
function CodePart({ form, set, withCategory }: PartProps & { withCategory: boolean }) {
  return (
    <FormPart title="Code" testId="code-part-code">
      <Field id="code-name" label="Name">
        <Input id="code-name" value={form.name} onChange={(event) => set('name')(event.target.value)} />
      </Field>
      <Field id="code-description" label="Description">
        <Input id="code-description" value={form.description} onChange={(event) => set('description')(event.target.value)} />
      </Field>
      {withCategory && (
        <Field id="code-category" label="Category">
          <Input id="code-category" value={form.category} onChange={(event) => set('category')(event.target.value)} />
        </Field>
      )}
    </FormPart>
  );
}

/** "Save as version n" (the one primary) and Cancel; "Retire code…" apart at the foot's right (ruling 18). */
function EditorFoot({ library, code, onSave, saveDisabled }: { library: CodeLibraryPath; code: CodeDetailView; onSave: () => void; saveDisabled: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-2 border-t pt-4" data-testid="code-editor-foot">
      <Button onClick={onSave} disabled={saveDisabled} data-testid="code-save">
        <span>Save as version {code.version + 1}</span>
      </Button>
      <Button variant="outline" asChild>
        <Link to={libraryListPath(library)} data-testid="code-cancel">
          Cancel
        </Link>
      </Button>
      <div className="ms-auto">
        <CodeRetireAction library={library} code={code} />
      </div>
    </div>
  );
}

/**
 * Edits a code in titled parts (page 50 ruling 18): every save is its next version (If-Match; 412 when someone else
 * saved first). A save ends in a toast; the page then shows the new version and the editor starts clean from it (keyed
 * by revision). A refusal is the red alert at the top, the input kept. Cancel goes back to the library list.
 */
export function CodeEditor({ library, code }: CodeEditorProps) {
  const { canViewMoney } = useCapabilities();
  const spec = LIBRARIES[library];
  const [form, setForm] = useState<CodeForm>(() => formOf(code));
  const change = useChangeCode(library);
  const feedback = useCodesSaveFeedback();
  const set = (key: keyof CodeForm) => (value: string | null) => setForm((current) => ({ ...current, [key]: value ?? '' }));
  const save = () => feedback.run(() => change.submit({ code, body: changeBodyOf(spec, form) }), `${code.code} saved as version ${code.version + 1}`).catch(() => undefined);
  useUnsavedChangesGuard(hasUnsavedChanges(form, formOf(code), [change.isPending]));
  return (
    <div className="space-y-4" data-testid="code-editor">
      {feedback.alert}
      <CodePart form={form} set={set} withCategory={spec.fields.includes('category')} />
      {spec.fields.includes('defaults') && <DefaultsPart form={form} set={set} />}
      {spec.fields.includes('costPerHour') && canViewMoney && (
        <ValuationPart code={code} form={form} onCost={(value) => setForm((current) => ({ ...current, costPerHour: value }))} />
      )}
      {spec.fields.includes('reportOrder') && <ReportsPart form={form} set={set} />}
      <PositionPart library={library} code={code} />
      <EditorFoot library={library} code={code} onSave={save} saveDisabled={change.isPending || form.name.trim() === ''} />
    </div>
  );
}
