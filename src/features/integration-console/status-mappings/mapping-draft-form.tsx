import { useEffect, useId, useState } from 'react';
import { useCreateStatusMapping } from '@/api/v2/queries/status-mappings';
import type { SourceStatusEntry, SourceStatusMappingView } from '@/api/v2/types/status-mappings';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { DateTimeInput } from '@/features/ux-kit/date-inputs';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { FormPart } from '@/features/ux-kit/form-part';
import { valuesDiffer } from '@/features/ux-kit/use-unsaved-changes-guard';
import { ConsoleRefusal } from '../components/console-refusal';
import { Field } from '../components/field';
import { sourceTitleOf } from './source-title';
import { initialMappingForm, mappingCreateBody, validateMappingForm, type StatusMappingFieldErrors, type StatusMappingFormValues } from './status-mapping-form';

export interface MappingDraftFormProps {
  /** the source's newest version for a new version of it, null for a new source */
  basis: SourceStatusMappingView | null;
  timezone: string;
  onDone: () => void;
  /** the dialog's Cancel: the page asks first when the form has typed values */
  onCancel: () => void;
  /** whether the form differs from what it opened with (the page's unsaved-changes question) */
  onDirtyChange: (dirty: boolean) => void;
}

const LAST_ROW_REASON = 'A version needs at least one status.';

function StatusRow({ row, index, only, onSet, onRemove }: { row: SourceStatusEntry; index: number; only: boolean; onSet: (next: Partial<SourceStatusEntry>) => void; onRemove: () => void }) {
  const switchId = useId();
  const reasonId = useId();
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 sm:col-span-2">
      <Input aria-label={`Source status ${index + 1}`} className="w-full font-mono sm:w-56" maxLength={64} value={row.status} onChange={(e) => onSet({ status: e.target.value })} data-testid="mapping-status" />
      <div className="flex items-center gap-2">
        <Switch id={switchId} checked={row.released} onCheckedChange={(released) => onSet({ released })} data-testid="mapping-released" />
        <Label htmlFor={switchId}>Released (authorized final record)</Label>
      </div>
      <Button variant="ghost" onClick={onRemove} disabled={only} aria-describedby={only ? reasonId : undefined}>
        Remove
      </Button>
      <DisabledReason id={reasonId} reason={only ? LAST_ROW_REASON : null} />
    </div>
  );
}

function StatusRows({ rows, onChange }: { rows: SourceStatusEntry[]; onChange: (rows: SourceStatusEntry[]) => void }) {
  const set = (index: number, next: Partial<SourceStatusEntry>) => onChange(rows.map((row, i) => (i === index ? { ...row, ...next } : row)));
  return (
    <div className="space-y-2 sm:col-span-2" data-testid="mapping-status-rows">
      {rows.map((row, index) => (
        <StatusRow key={index} row={row} index={index} only={rows.length === 1} onSet={(next) => set(index, next)} onRemove={() => onChange(rows.filter((_, i) => i !== index))} />
      ))}
      <Button variant="outline" onClick={() => onChange([...rows, { status: '', released: false }])} data-testid="mapping-add-status">
        Add status
      </Button>
    </div>
  );
}

function SourcePart({ basis, values, error, onChange }: { basis: SourceStatusMappingView | null; values: StatusMappingFormValues; error?: string; onChange: (sourceSystem: string) => void }) {
  return (
    <FormPart title="Source">
      {basis ? (
        <div className="space-y-1 text-sm">
          <p className="font-medium">Source system</p>
          <p data-testid="mapping-source">{basis.sourceSystem === 'import' ? sourceTitleOf(basis.sourceSystem) : values.sourceSystem}</p>
        </div>
      ) : (
        <Field id="mapping-source" label="Source system" error={error} hint="Use import for API and file imports of production reports.">
          <Input id="mapping-source" value={values.sourceSystem} onChange={(e) => onChange(e.target.value)} data-testid="mapping-source" />
        </Field>
      )}
    </FormPart>
  );
}

/**
 * Drafts a new mapping version (SME R13; page 57 ruling 11) in titled parts — Source · When it applies · Statuses ·
 * Notes — with 40 px controls. It applies only after the source owner (someone other than its author) approves it; the
 * server decides roles and overlaps. The page asks before the dialog closes with typed values.
 */
export function MappingDraftForm({ basis, timezone, onDone, onCancel, onDirtyChange }: MappingDraftFormProps) {
  const create = useCreateStatusMapping();
  const [initial] = useState<StatusMappingFormValues>(() => initialMappingForm(basis));
  const [values, setValues] = useState<StatusMappingFormValues>(initial);
  const [errors, setErrors] = useState<StatusMappingFieldErrors>({});
  const set = <K extends keyof StatusMappingFormValues>(key: K, value: StatusMappingFormValues[K]) => setValues((v) => ({ ...v, [key]: value }));
  const dirty = valuesDiffer(values, initial);
  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange]);
  const save = () => {
    const found = validateMappingForm(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    create.submit(mappingCreateBody(values)).then(onDone, () => undefined);
  };
  return (
    <div className="space-y-4" data-testid="mapping-draft-form">
      <SourcePart basis={basis} values={values} error={errors.sourceSystem} onChange={(sourceSystem) => set('sourceSystem', sourceSystem)} />
      <FormPart title="When it applies">
        <DateTimeInput label="Effective from" required value={values.effectiveFrom} timeZone={timezone} error={errors.effectiveFrom ?? null} onChange={(iso) => set('effectiveFrom', iso)} />
      </FormPart>
      <FormPart title="Statuses">
        <StatusRows rows={values.statuses} onChange={(rows) => set('statuses', rows)} />
        {errors.statuses && (
          <p role="alert" className="text-sm text-danger sm:col-span-2" data-testid="field-error-mapping-statuses">
            {errors.statuses}
          </p>
        )}
      </FormPart>
      <FormPart title="Notes">
        <div className="sm:col-span-2">
          <Field id="mapping-notes" label="Notes (optional)" hint="The source workflow documentation this follows">
            <Textarea id="mapping-notes" rows={2} maxLength={2000} value={values.notes} onChange={(e) => set('notes', e.target.value)} />
          </Field>
        </div>
      </FormPart>
      <ConsoleRefusal error={create.error} />
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button onClick={save} disabled={create.isPending} data-testid="mapping-save">
          Save draft
        </Button>
      </div>
    </div>
  );
}
