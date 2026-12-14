import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useCodeList, useCreateCode } from '@/api/v2/queries/codes-admin';
import type { CodeDetailView, CodeLibraryPath } from '@/api/v2/types/codes-admin';
import { Button } from '@/features/ux-kit/controls/button';
import { DialogShell } from '@/features/ux-kit/controls/dialog-shell';
import { Input } from '@/features/ux-kit/controls/input';
import { Field } from '@/features/integration-console/components/field';
import { ObjectSearchSelect } from '@/features/ux-kit/band';
import { codeNameLabel } from '@/features/ux-kit/format/code-name';
import { GATEWAY_CODE_LABEL, needsTypedCode, TYPE_GATEWAY_CODE_HINT } from '@/features/ux-kit/format/gateway-code';
import { StepForm, useSteps, type FormStep, type StepOutcome } from '@/features/ux-kit/step-form';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { AdminRefusalAlert } from '../components/admin-refusal-alert';
import { useNewCodeForm } from '../hooks/use-new-code-form';
import { LIBRARIES, singularLabel } from '../model/code-fields';
import { codePagePath } from '../model/codes-save-result';
import { CREATE_INFO } from '../model/codes-help';
import { createDisabledReason, newCodeErrors } from '../model/new-code';
import { DefaultsPart, DescriptionFields } from './code-editor-parts';

export interface CodeCreateDialogProps {
  library: CodeLibraryPath;
  /** proposed parent (the code whose page the dialog was opened from) */
  parentId: string | null;
  /** the dialog is done (cancelled, closed, or an action of the result chosen) */
  onClose: () => void;
}

/** On hover of the gateway code (owner 14 Dec 2026: no hint text under fields). */
const CODE_HINT = 'Proposed from the name; change it to the code the gateway sends. Unique in this library; letters, digits and . _ : -';

type NewCodeForm = ReturnType<typeof useNewCodeForm>;

interface CodeStepProps {
  library: CodeLibraryPath;
  form: NewCodeForm;
  codeError: string | undefined;
  parents: readonly CodeDetailView[];
  loading: boolean;
}

/** Step 1: the name, the gateway code that follows it until typed, and (hierarchical libraries) the parent. */
function CodeStep({ library, form, codeError, parents, loading }: CodeStepProps) {
  return (
    <div className="space-y-3">
      <Field id="new-name" label="Name" required>
        <Input id="new-name" className="max-w-sm" value={form.name} onChange={(event) => form.setName(event.target.value)} />
      </Field>
      <Field id="new-code" label={GATEWAY_CODE_LABEL} required error={codeError}>
        <Input id="new-code" className="w-48 font-mono" title={needsTypedCode(form) ? TYPE_GATEWAY_CODE_HINT : CODE_HINT} value={form.code} onChange={(event) => form.setCode(event.target.value)} />
      </Field>
      {LIBRARIES[library].hierarchical && (
        <div className="space-y-1.5">
          <p className="text-sm font-medium">Parent</p>
          <ObjectSearchSelect
            mode="single"
            size="form"
            label="Parent"
            allLabel={loading ? 'Loading codes…' : 'Top level'}
            options={[{ value: '', label: 'Top level' }, ...parents.map((entry) => ({ value: entry.id, label: codeNameLabel(entry) }))]}
            selected={form.parent ? [form.parent] : []}
            onChange={(next) => form.setParent(next[0] ?? '')}
            testId="new-parent"
          />
        </div>
      )}
    </div>
  );
}

/** Step 2: description, category (where the library has it) and the classification defaults (reason codes). */
function DetailsStep({ library, form }: { library: CodeLibraryPath; form: NewCodeForm }) {
  const spec = LIBRARIES[library];
  return (
    <div className="space-y-3">
      <DescriptionFields form={form.fields} set={form.set} idPrefix="new-code" withCategory={spec.fields.includes('category')} />
      {spec.fields.includes('defaults') && <DefaultsPart form={form.fields} set={form.set} idPrefix="new-code" />}
    </div>
  );
}

interface OutcomeInput {
  library: CodeLibraryPath;
  created: CodeDetailView | null;
  failure: unknown;
  addAnother: () => void;
  backToForm: () => void;
  onClose: () => void;
}

/** Created: its page, another code, close. Refused: the reason (409 duplicate, 422 bad parent) and the way back. */
function outcomeOf({ library, created, failure, addAnother, backToForm, onClose }: OutcomeInput): StepOutcome | null {
  if (created) {
    return {
      kind: 'success',
      title: `${singularLabel(library)} created`,
      detail: codeNameLabel(created),
      actions: (
        <>
          <Button asChild><Link to={codePagePath(library, created.id)} onClick={onClose} data-testid="code-created-view">View code</Link></Button>
          <Button type="button" variant="secondary" onClick={addAnother}>Add another</Button>
          <Button type="button" variant="secondary" onClick={onClose}>Close</Button>
        </>
      ),
    };
  }
  if (failure === null) return null;
  return { kind: 'error', title: 'The code was not created', detail: <AdminRefusalAlert error={failure} />, actions: <Button type="button" onClick={backToForm}>Back to the form</Button> };
}

/**
 * New code (version 1) under an optional parent, with every field the edit form has (B2), as a step form in the dialog
 * (owner 14 Dec 2026): Code → Details, then the success screen or the failure screen. The "!" says it is live at once.
 * Duplicates (409) and bad parents (422) come from the same create call as before. Mounted while open.
 */
export function CodeCreateDialog({ library, parentId, onClose }: CodeCreateDialogProps) {
  const spec = LIBRARIES[library];
  const create = useCreateCode(library);
  const lookup = useCodeList(library, {});
  const form = useNewCodeForm(library, spec.hierarchical && parentId ? parentId : '');
  const [created, setCreated] = useState<CodeDetailView | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const errors = newCodeErrors(form.code, lookup.items.map((entry) => entry.code));
  const blocked = create.isPending ? null : createDisabledReason(form.code, form.name, errors);
  const steps: FormStep[] = [
    { key: 'code', label: 'Code', content: <CodeStep library={library} form={form} codeError={errors.code} parents={lookup.items.filter((entry) => entry.active)} loading={lookup.isLoading} />, blockedReason: blocked },
    { key: 'details', label: 'Details', content: <DetailsStep library={library} form={form} />, blockedReason: blocked },
  ];
  const state = useSteps(steps.length);
  const submit = async () => {
    setFailure(null);
    try {
      setCreated(await create.submit(form.body()));
    } catch (error) {
      setFailure(error);
    }
  };
  const addAnother = () => {
    form.reset();
    setCreated(null);
    state.goTo(0);
  };
  const outcome = outcomeOf({ library, created, failure, addAnother, backToForm: () => { setFailure(null); state.goTo(0); }, onClose });
  return (
    <DialogShell open onOpenChange={(next) => !next && onClose()} size="md" title={`New ${singularLabel(library).toLowerCase()}`} titleAside={<WarnGlyph text={CREATE_INFO} />} testId="code-create-dialog">
      <StepForm framed={false} testId="code-create" steps={steps} state={state} submitLabel="Create" onSubmit={() => void submit()} submitting={create.isPending} onCancel={onClose} outcome={outcome} />
    </DialogShell>
  );
}
