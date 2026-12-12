import { useEffect, useState } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import { Input } from '@/features/ux-kit/controls/input';
import { Textarea } from '@/components/ui/textarea';
import { useProposeUncertaintyBudget, useUncertaintyPreview } from '@/api/v2/queries/uncertainty-budgets';
import { DateTimeInput } from '@/features/ux-kit/date-inputs';
import { DecimalInput } from '@/features/ux-kit/decimal-input';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { FormField } from '@/features/ux-kit/form-field';
import { FormPart } from '@/features/ux-kit/form-part';
import { Section } from '@/features/ux-kit/page-layout/section';
import { hasUnsavedChanges } from '@/features/ux-kit/use-unsaved-changes-guard';
import { budgetFormHelp } from '../model/budget-help';
import { budgetBody, emptyBudget, invalidComponentRows, invalidCorrelationRows, previewBody, validateBudget, type BudgetErrors, type BudgetFormValues } from '../model/budget-form';
import { BudgetResult } from './budget-result';
import { ComponentsEditor } from './components-editor';
import { ComponentsTable } from './components-table';
import { CorrelationsEditor } from './correlations-editor';

type Setter = <K extends keyof BudgetFormValues>(key: K, value: BudgetFormValues[K]) => void;

interface PartProps {
  values: BudgetFormValues;
  errors: BudgetErrors;
  set: Setter;
}

function BoundaryPart({ values, errors, set }: PartProps) {
  return (
    <FormPart title="Boundary">
      <FormField id="budgetBoundary" label="Measurement boundary" error={errors.boundary}>
        {/* "New budget" hides while the form is open (UI review 38.9), so the form's first field takes the focus */}
        <Input id="budgetBoundary" autoFocus placeholder="reactor_outlet" maxLength={64} value={values.boundary} onChange={(e) => set('boundary', e.target.value)} />
      </FormField>
      <FormField id="budgetUom" label="Unit of measure" error={errors.uom}>
        <Input id="budgetUom" maxLength={50} value={values.uom} onChange={(e) => set('uom', e.target.value)} />
      </FormField>
      <FormField id="budgetK" label="Coverage factor k">
        <DecimalInput id="budgetK" scale={3} value={values.coverageFactor} onChange={(v) => set('coverageFactor', v)} />
      </FormField>
    </FormPart>
  );
}

function ResultPart({ values, preview }: { values: BudgetFormValues; preview: ReturnType<typeof useUncertaintyPreview> }) {
  const inputs = values.components.map((c) => ({ standardUncertainty: c.standardUncertainty, sensitivity: c.sensitivity }));
  return (
    <FormPart title="Result">
      <div className="space-y-3 sm:col-span-2">
        <Button type="button" size="sm" variant="outline" disabled={preview.isPending} onClick={() => preview.mutate(previewBody(values))} data-testid="budget-compute">
          Compute
        </Button>
        {preview.error !== null && <FriendlyErrorAlert error={preview.error} title="The budget cannot be computed" />}
        {preview.data && (
          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
            <BudgetResult {...preview.data} uom={values.uom} />
            <ComponentsTable contributions={preview.data.contributions} inputs={inputs} uom={values.uom} />
          </div>
        )}
      </div>
    </FormPart>
  );
}

function EvidencePart({ values, errors, set, timezone }: PartProps & { timezone: string }) {
  return (
    <FormPart title="Evidence and dates">
      <FormField id="budgetCalibration" label="Calibration evidence" error={errors.calibrationRef}>
        <Input id="budgetCalibration" placeholder="Calibration certificates, test reports" value={values.calibrationRef} onChange={(e) => set('calibrationRef', e.target.value)} />
      </FormField>
      <FormField id="budgetEvidence" label="Further evidence (optional)">
        <Input id="budgetEvidence" value={values.evidenceRef} onChange={(e) => set('evidenceRef', e.target.value)} />
      </FormField>
      <DateTimeInput label="Takes effect" value={values.effectiveFrom} timeZone={timezone} error={errors.effectiveFrom ?? null} onChange={(v) => set('effectiveFrom', v)} />
      <DateTimeInput label="Next review" value={values.reviewDueAt} timeZone={timezone} error={errors.reviewDueAt ?? null} onChange={(v) => set('reviewDueAt', v)} />
      <FormField id="budgetNotes" label="Note (optional)">
        <Textarea id="budgetNotes" rows={2} value={values.notes} onChange={(e) => set('notes', e.target.value)} />
      </FormField>
    </FormPart>
  );
}

function InputParts({ values, errors, set }: PartProps) {
  return (
    <>
      <FormPart title="Components" hint={`Standard uncertainty is one standard deviation, in ${values.uom || 'the budget unit'}`}>
        <div className="space-y-2 sm:col-span-2">
          <ComponentsEditor rows={values.components} uom={values.uom} invalidRows={errors.components ? invalidComponentRows(values) : []} onChange={(rows) => set('components', rows)} />
          {errors.components && <p className="text-xs text-destructive">{errors.components}</p>}
        </div>
      </FormPart>
      <FormPart title="Correlations (optional)" hint="Components are independent unless stated">
        <div className="space-y-2 sm:col-span-2">
          <CorrelationsEditor rows={values.correlations} components={values.components} invalidRows={errors.correlations ? invalidCorrelationRows(values) : []} onChange={(rows) => set('correlations', rows)} />
          {errors.correlations && <p className="text-xs text-destructive">{errors.correlations}</p>}
        </div>
      </FormPart>
    </>
  );
}

export interface BudgetFormProps {
  unitId: string;
  timezone: string;
  onDone: () => void;
  /** tells the page whether the draft has unsaved changes (the page's guard asks before leaving or changing unit) */
  onDirtyChange: (dirty: boolean) => void;
  /** the page's leave question; Cancel asks it when the draft has changes */
  confirmLeave: () => Promise<boolean>;
}

/**
 * SME E4, page 38 ruling 14: "New uncertainty budget" — one boundary's components, optional correlations and coverage
 * factor, with the calibration evidence and the next review, in titled parts. "Compute" asks the server for the
 * combined and expanded uncertainty; the browser never computes them.
 */
export function BudgetForm({ unitId, timezone, onDone, onDirtyChange, confirmLeave }: BudgetFormProps) {
  const [initial] = useState<BudgetFormValues>(() => emptyBudget(new Date().toISOString()));
  const [values, setValues] = useState<BudgetFormValues>(initial);
  const [errors, setErrors] = useState<BudgetErrors>({});
  const preview = useUncertaintyPreview();
  const propose = useProposeUncertaintyBudget();
  const dirty = hasUnsavedChanges(values, initial, [propose.isPending]);
  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange]);
  useEffect(() => () => onDirtyChange(false), [onDirtyChange]);
  const set: Setter = (key, value) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    if (key === 'components' || key === 'correlations' || key === 'coverageFactor') preview.reset();
  };
  const save = async () => {
    const found = validateBudget(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    if (await propose.submit(budgetBody(values, unitId)).catch(() => null)) onDone();
  };
  const cancel = async () => { if (await confirmLeave()) onDone(); };
  return (
    <Section framed title="New uncertainty budget" help={budgetFormHelp()} attributes={{ 'data-testid': 'budget-form' }}>
      <div className="space-y-4">
        <BoundaryPart values={values} errors={errors} set={set} />
        <InputParts values={values} errors={errors} set={set} />
        <ResultPart values={values} preview={preview} />
        <EvidencePart values={values} errors={errors} set={set} timezone={timezone} />
        {propose.error !== null && <FriendlyErrorAlert error={propose.error} title="The budget was not saved" />}
        <div className="flex gap-2">
          <Button onClick={save} disabled={propose.isPending} data-testid="budget-save">Propose budget</Button>
          <Button variant="outline" onClick={() => void cancel()}>Cancel</Button>
        </div>
      </div>
    </Section>
  );
}
