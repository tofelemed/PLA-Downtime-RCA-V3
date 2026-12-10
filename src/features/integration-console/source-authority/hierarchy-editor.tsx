import { useEffect, useId, useState } from 'react';
import { useDraftSourceAuthorityVersion } from '@/api/v2/queries/source-authority';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { BackdateOverlapList } from '@/features/policy-backdate/backdate-overlap-list';
import { backdateBodyOf, backdateErrors, EMPTY_BACKDATE, type BackdateErrors } from '@/features/policy-backdate/backdate-model';
import { CommissioningBackdateFields } from '@/features/policy-backdate/commissioning-backdate-fields';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { FormPart } from '@/features/ux-kit/form-part';
import { valuesDiffer } from '@/features/ux-kit/use-unsaved-changes-guard';
import { ConsoleRefusal } from '../components/console-refusal';
import { Field } from '../components/field';
import { NativeSelect } from '../components/native-select';
import { emptyEntry, FALLBACK_CONDITIONS, hierarchyDraftBody, initialHierarchyForm, validateHierarchyForm, type EntryValues, type HierarchyFieldErrors, type HierarchyFormValues } from './hierarchy-form';
import { HierarchyEntryFields } from './hierarchy-entry-fields';
import { useHierarchyBase } from './use-hierarchy-base';

const SCOPE_OPTIONS = [
  { value: 'unit', label: 'This unit' },
  { value: 'plant', label: 'The whole plant' },
];

const MAX_SOURCES = 10;

export interface HierarchyEditorProps {
  unitId: string;
  onDone: () => void;
  /** the sheet's Cancel: the page asks first when the draft has typed values */
  onCancel: () => void;
  /** whether the draft differs from the version it started from (the page's unsaved-changes question) */
  onDirtyChange: (dirty: boolean) => void;
}

function Conditions({ value, onChange }: { value: string[]; onChange: (next: string[]) => void }) {
  const toggle = (condition: string, on: boolean) => onChange(on ? [...value, condition] : value.filter((c) => c !== condition));
  const base = useId();
  return (
    <div className="space-y-2 sm:col-span-2" data-testid="authority-conditions">
      <p className="text-sm font-medium">A lower rank replaces a better one when that one has</p>
      <div className="flex flex-wrap gap-x-5 gap-y-2">
        {FALLBACK_CONDITIONS.map((c) => (
          <div key={c.value} className="flex items-center gap-2">
            <Switch id={`${base}-${c.value}`} checked={value.includes(c.value)} onCheckedChange={(on) => toggle(c.value, on)} />
            <Label htmlFor={`${base}-${c.value}`}>{c.label}</Label>
          </div>
        ))}
      </div>
    </div>
  );
}

function SourcesPart({ entries, boundary, errors, onEntries }: { entries: EntryValues[]; boundary: string; errors: HierarchyFieldErrors; onEntries: (next: EntryValues[]) => void }) {
  const reasonId = useId();
  const full = entries.length >= MAX_SOURCES;
  const move = (from: number, to: number) => {
    const next = [...entries];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    onEntries(next);
  };
  return (
    <FormPart title="Sources, best first">
      <div className="space-y-4 sm:col-span-2">
        {errors.entries && <p role="alert" className="text-sm text-danger">{errors.entries}</p>}
        {entries.map((entry, index) => (
          <HierarchyEntryFields
            key={index}
            index={index}
            count={entries.length}
            entry={entry}
            error={errors.entry?.[index]}
            onChange={(next) => onEntries(entries.map((e, i) => (i === index ? next : e)))}
            onMove={(to) => move(index, to)}
            onRemove={() => onEntries(entries.filter((_, i) => i !== index))}
          />
        ))}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Button variant="outline" disabled={full} aria-describedby={full ? reasonId : undefined} onClick={() => onEntries([...entries, emptyEntry(boundary)])} data-testid="authority-add-entry">
            Add source
          </Button>
          <DisabledReason id={reasonId} reason={full ? 'At most 10 sources.' : null} />
        </div>
      </div>
    </FormPart>
  );
}

interface EditorFormProps {
  initial: HierarchyFormValues;
  unitId: string;
  onDone: () => void;
  onCancel: () => void;
  onDirtyChange: (dirty: boolean) => void;
}

function EditorForm({ initial, unitId, onDone, onCancel, onDirtyChange }: EditorFormProps) {
  const draft = useDraftSourceAuthorityVersion();
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<HierarchyFieldErrors>({});
  const [backdate, setBackdate] = useState(EMPTY_BACKDATE);
  const [backdateProblems, setBackdateProblems] = useState<BackdateErrors>({});
  const set = <K extends keyof HierarchyFormValues>(key: K, value: HierarchyFormValues[K]) => setValues((v) => ({ ...v, [key]: value }));
  const dirty = valuesDiffer(values, initial) || valuesDiffer(backdate, EMPTY_BACKDATE);
  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange]);
  const save = () => {
    const found = validateHierarchyForm(values);
    const backdateFound = backdateErrors(backdate);
    setErrors(found);
    setBackdateProblems(backdateFound);
    if (Object.keys(found).length > 0 || Object.keys(backdateFound).length > 0) return;
    draft.submit({ ...hierarchyDraftBody(values, unitId), ...backdateBodyOf(backdate) }).then(onDone, () => undefined);
  };
  return (
    <div className="space-y-4" data-testid="authority-editor">
      <FormPart title="Boundary and step-down">
        <Field id="authority-boundary" label="Measurement boundary" error={errors.boundary} hint="The boundary the ranked sources stand for, e.g. reactor_outlet">
          <Input id="authority-boundary" value={values.boundary} onChange={(e) => set('boundary', e.target.value)} data-testid="authority-boundary" />
        </Field>
        <Conditions value={values.conditions} onChange={(next) => set('conditions', next)} />
      </FormPart>
      <SourcesPart entries={values.entries} boundary={values.boundary} errors={errors} onEntries={(next) => set('entries', next)} />
      <FormPart title="Late data">
        <Field id="authority-late-window" label="Late data window (days)" error={errors.lateDataWindowDays} hint="Late or corrected data recomputes a period this many days after its end; an approved day gets a proposal">
          <Input id="authority-late-window" inputMode="numeric" value={values.lateDataWindowDays} onChange={(e) => set('lateDataWindowDays', e.target.value)} data-testid="authority-late-window" />
        </Field>
      </FormPart>
      <FormPart title="Commissioning backdate">
        <div className="sm:col-span-2">
          <CommissioningBackdateFields idPrefix="authority" value={backdate} onChange={setBackdate} errors={backdateProblems} takesEffect="approval" />
        </div>
      </FormPart>
      <FormPart title="Notes">
        <div className="sm:col-span-2">
          <Field id="authority-notes" label="Notes (optional)">
            <Textarea id="authority-notes" rows={2} maxLength={2000} value={values.notes} onChange={(e) => set('notes', e.target.value)} />
          </Field>
        </div>
      </FormPart>
      <ConsoleRefusal error={draft.error} />
      <BackdateOverlapList error={draft.error} />
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button onClick={save} disabled={draft.isPending} data-testid="authority-save">
          Save draft
        </Button>
      </div>
    </div>
  );
}

/**
 * Drafts a new source priority version for the unit or the whole plant (page 58 ruling 12), starting from the version in
 * force for that scope (with nothing approved yet: the newest version, or the default, S1), in titled parts: Applies to · Boundary and step-down · Sources, best first · Late data · Commissioning
 * backdate · Notes. It applies only once production accounting — an independent approver, or the author acting as
 * SuperAdmin — approves it; the server checks ranks, classes, boundaries and lags and its refusal is shown as it is.
 */
export function HierarchyEditor({ unitId, onDone, onCancel, onDirtyChange }: HierarchyEditorProps) {
  const [scope, setScope] = useState<'unit' | 'plant'>('unit');
  const base = useHierarchyBase(unitId, scope);
  return (
    <div className="space-y-4" data-testid="authority-draft-form">
      <FormPart title="Applies to">
        <Field id="authority-scope" label="Applies to">
          <NativeSelect id="authority-scope" testId="authority-scope" size="form" value={scope} onChange={(v) => setScope(v === 'plant' ? 'plant' : 'unit')} options={SCOPE_OPTIONS} />
        </Field>
      </FormPart>
      <DataState state={dataStateOf(base.query)} error={base.query.error} onRetry={() => void base.query.refetch()}>
        {base.ready && <EditorForm key={base.key} initial={initialHierarchyForm(base.policy, scope)} unitId={unitId} onDone={onDone} onCancel={onCancel} onDirtyChange={onDirtyChange} />}
      </DataState>
    </div>
  );
}
