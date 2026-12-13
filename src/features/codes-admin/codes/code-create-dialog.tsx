import { useRef, useState } from 'react';
import { useCodeList, useCreateCode } from '@/api/v2/queries/codes-admin';
import type { CodeDetailView, CodeLibraryPath } from '@/api/v2/types/codes-admin';
import { Button } from '@/features/ux-kit/controls/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/features/ux-kit/controls/input';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { Field } from '@/features/integration-console/components/field';
import { ObjectSearchSelect } from '@/features/ux-kit/band';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { focusFirstField } from '@/features/ux-kit/focus-first-field';
import { SaveResultDialog, type SaveResult } from '@/features/ux-kit/save-result';
import { useCodesSaveFeedback } from '../hooks/use-codes-save-feedback';
import { useNewCodeForm } from '../hooks/use-new-code-form';
import { LIBRARIES, singularLabel } from '../model/code-fields';
import { codeCreatedResult } from '../model/codes-save-result';
import { CREATE_INFO } from '../model/codes-help';
import { DefaultsPart, DescriptionFields } from './code-editor-parts';
import { createDisabledReason, newCodeErrors } from '../model/new-code';
import { codeNameLabel } from '@/features/ux-kit/format/code-name';
import { GATEWAY_CODE_LABEL, needsTypedCode, TYPE_GATEWAY_CODE_HINT } from '@/features/ux-kit/format/gateway-code';

export interface CodeCreateDialogProps {
  library: CodeLibraryPath;
  /** proposed parent (the code whose page the dialog was opened from) */
  parentId: string | null;
  /** the dialog and its result dialog are done (cancelled, or an action of the result chosen) */
  onClose: () => void;
}

/** The result dialog of a create; "Add another" brings the empty form back instead of closing. */
function useCreatedResult(onClose: () => void, resetForm: () => void) {
  const [result, setResult] = useState<SaveResult | null>(null);
  const addingAnother = useRef(false);
  const addAnother = () => {
    addingAnother.current = true;
    resetForm();
  };
  const close = () => {
    setResult(null);
    if (addingAnother.current) addingAnother.current = false;
    else onClose();
  };
  return { result, show: setResult, addAnother, close };
}

interface NewCodeFieldsProps {
  library: CodeLibraryPath;
  form: ReturnType<typeof useNewCodeForm>;
  codeError: string | undefined;
  parents: readonly CodeDetailView[];
  loading: boolean;
}

/** Code, name, parent and, as in the edit form, description, category and the classification defaults (B2). */
function NewCodeFields({ library, form, codeError, parents, loading }: NewCodeFieldsProps) {
  const spec = LIBRARIES[library];
  return (
    <>
      <Field id="new-name" label="Name" required>
        <Input id="new-name" value={form.name} onChange={(event) => form.setName(event.target.value)} />
      </Field>
      <Field id="new-code" label={GATEWAY_CODE_LABEL} required hint={needsTypedCode(form) ? TYPE_GATEWAY_CODE_HINT : 'Proposed from the name; change it to the code the gateway sends. Unique in this library; letters, digits and . _ : -'} error={codeError}>
        <Input id="new-code" value={form.code} onChange={(event) => form.setCode(event.target.value)} />
      </Field>
      {LIBRARIES[library].hierarchical && (
        <div className="space-y-1.5">
          <p className="text-sm font-medium">Parent</p>
          {/* the shared search select at the form height, "Top level" when empty (page 50 ruling 23) */}
          <ObjectSearchSelect
            mode="single"
            size="form"
            label="Parent"
            widthClass="w-full"
            allLabel={loading ? 'Loading codes…' : 'Top level'}
            options={[{ value: '', label: 'Top level' }, ...parents.map((entry) => ({ value: entry.id, label: codeNameLabel(entry) }))]}
            selected={form.parent ? [form.parent] : []}
            onChange={(next) => form.setParent(next[0] ?? '')}
            testId="new-parent"
          />
        </div>
      )}
      <DescriptionFields form={form.fields} set={form.set} idPrefix="new-code" withCategory={spec.fields.includes('category')} />
      {spec.fields.includes('defaults') && <DefaultsPart form={form.fields} set={form.set} idPrefix="new-code" />}
    </>
  );
}

/**
 * New code (version 1) under an optional parent, with every field the edit form has (B2); duplicates (409) and bad parents (422) come from the
 * server and show as the red alert at the top of the dialog, the input kept. A create ends in the result
 * dialog (View code · Add another · Back to Code libraries · Next). Mounted while open, so every opening
 * starts from an empty form.
 */
export function CodeCreateDialog({ library, parentId, onClose }: CodeCreateDialogProps) {
  const spec = LIBRARIES[library];
  const body = useRef<HTMLDivElement>(null);
  const create = useCreateCode(library);
  const lookup = useCodeList(library, {});
  const capabilities = useCapabilities();
  const feedback = useCodesSaveFeedback();
  const form = useNewCodeForm(library, spec.hierarchical && parentId ? parentId : '');
  const created = useCreatedResult(onClose, () => { form.reset(); feedback.clearFailure(); });
  const errors = newCodeErrors(form.code, lookup.items.map((entry) => entry.code));
  const disabledReason = createDisabledReason(form.code, form.name, errors);
  const parents = lookup.items.filter((entry) => entry.active);
  const submit = async () => {
    const saved = await feedback.run(() => create.submit(form.body()), null).catch(() => null);
    if (saved) created.show(codeCreatedResult(library, saved, { capabilities, onAddAnother: created.addAnother }));
  };
  return (
    <>
      <Dialog open={created.result === null} onOpenChange={(next) => !next && onClose()}>
        <DialogContent
          className="flex max-h-[90vh] flex-col"
          data-testid="code-create-dialog"
          onOpenAutoFocus={(event) => focusFirstField(body.current, event)}
        >
          <DialogHeader>
            <DialogTitle>New {singularLabel(library).toLowerCase()}</DialogTitle>
            {/* the act takes effect without review, so the warning is the dialog's one-line description (ruling 23) */}
            <DialogDescription>{CREATE_INFO}</DialogDescription>
          </DialogHeader>
          <div ref={body} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-1 pb-1">
            {feedback.alert}
            <NewCodeFields library={library} form={form} codeError={errors.code} parents={parents} loading={lookup.isLoading} />
          </div>
          <DisabledReason id="code-create-reason" reason={create.isPending ? null : disabledReason} />
          <DialogFooter>
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={submit} disabled={create.isPending || disabledReason !== null} aria-describedby={disabledReason ? 'code-create-reason' : undefined} data-testid="code-create-submit">
              Create
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <SaveResultDialog result={created.result} onClose={created.close} />
    </>
  );
}
