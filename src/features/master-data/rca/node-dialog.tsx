import { useState, type FormEvent } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import { DialogShell } from '@/features/ux-kit/controls/dialog-shell';
import { CAUSE_CATEGORY_LABELS } from '@/features/ux-kit/labels';
import { nameWithFollowingCode, needsTypedCode, TYPE_CODE_HINT } from '@/features/ux-kit/format/gateway-code';
import type { CauseCategory } from '../api/master-data-types';
import { compactErrors, requiredText, type FieldErrors } from '../model/field-errors';
import { ChoiceSelectField, STEP_CLASS, TextAreaField, TextInputField } from '../plant-equipment/form-fields';
import type { NodeFields } from './logic-tree-model';

const CATEGORY_OPTIONS = Object.entries(CAUSE_CATEGORY_LABELS).map(([value, label]) => ({ value, label }));
const FORM_ID = 'logic-node-form';

export interface NodeDialogProps {
  title: string;
  initial: NodeFields;
  /** codes already used by other nodes of the tree (a node code must be unique in its template) */
  takenCodes: ReadonlySet<string>;
  onSubmit: (fields: NodeFields) => void;
  onClose: () => void;
}

/** The code's rule on hover: proposed from a new node's name, unique in the template. */
function codeHint(isNew: boolean, fields: NodeFields): string {
  if (!isNew) return 'Unique in this template.';
  return needsTypedCode(fields) ? TYPE_CODE_HINT : 'Proposed from the name; you can change it. Unique in this template.';
}

/** Add or edit one logic-tree node (owner 14 Dec 2026, the shared dialog): name, code, category, description; Cancel then Apply. */
export function NodeDialog({ title, initial, takenCodes, onSubmit, onClose }: NodeDialogProps) {
  const [fields, setFields] = useState(initial);
  // a new node (no code yet) proposes its code from the name; an existing node keeps its code (S7)
  const [isNew] = useState(initial.code === '');
  const [errors, setErrors] = useState<FieldErrors>({});
  const submit = (event: FormEvent) => {
    event.preventDefault();
    // the dialog is portalled out of the template's form, but React still bubbles its submit there
    event.stopPropagation();
    const code = fields.code.trim();
    const found = compactErrors({
      name: requiredText(fields.name, 'Name'),
      code: requiredText(code, 'Code') ?? (takenCodes.has(code.toLowerCase()) ? 'Another node of this tree already uses this code.' : undefined),
    });
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    onSubmit({ ...fields, name: fields.name.trim(), code });
    onClose();
  };
  const footer = (
    <>
      <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
      <Button type="submit" form={FORM_ID}>Apply</Button>
    </>
  );
  return (
    <DialogShell open onOpenChange={(open) => !open && onClose()} title={title} footer={footer} testId="logic-node-dialog">
      <form id={FORM_ID} onSubmit={submit} className={STEP_CLASS} noValidate>
        <TextInputField id="node-name" label="Name" value={fields.name} onChange={(name) => setFields({ ...fields, ...(isNew ? nameWithFollowingCode(fields, name) : { name }) })} error={errors.name} required widthClass="w-80" />
        <TextInputField id="node-code" label="Code" value={fields.code} onChange={(code) => setFields({ ...fields, code })} error={errors.code} hint={codeHint(isNew, fields)} required widthClass="w-56" mono />
        <ChoiceSelectField id="node-category" label="Category" value={fields.category} onChange={(category) => setFields({ ...fields, category: category as CauseCategory })} options={CATEGORY_OPTIONS} />
        <TextAreaField id="node-description" label="Description" value={fields.description} onChange={(description) => setFields({ ...fields, description })} />
      </form>
    </DialogShell>
  );
}
