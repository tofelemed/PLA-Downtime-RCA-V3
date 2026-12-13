import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/features/ux-kit/controls/button';
import { Input } from '@/features/ux-kit/controls/input';
import { DateTimeInput } from '@/features/ux-kit/date-inputs';
import { DecimalInput } from '@/features/ux-kit/decimal-input';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { FormField } from '@/features/ux-kit/form-field';
import { previewBody } from '../model/budget-form';
import { BudgetResult } from './budget-result';
import { ComponentsTable } from './components-table';
import type { BudgetDraft } from './use-budget-draft';

const ROW = 'flex flex-wrap items-start gap-4';

/** Boundary name, unit of measure and coverage factor k, each sized to what it holds. */
export function BoundaryStep({ draft }: { draft: BudgetDraft }) {
  const { values, set } = draft;
  return (
    <div className={ROW}>
      <FormField id="budgetBoundary" label="Measurement boundary" className="w-64">
        <Input id="budgetBoundary" autoFocus placeholder="reactor_outlet" maxLength={64} value={values.boundary} onChange={(e) => set('boundary', e.target.value)} />
      </FormField>
      <FormField id="budgetUom" label="Unit of measure" className="w-28">
        <Input id="budgetUom" maxLength={50} value={values.uom} onChange={(e) => set('uom', e.target.value)} />
      </FormField>
      <FormField id="budgetK" label="Coverage factor k" className="w-32">
        <DecimalInput id="budgetK" scale={3} value={values.coverageFactor} onChange={(v) => set('coverageFactor', v)} />
      </FormField>
    </div>
  );
}

/** "Compute" asks the server for u_c and U; the result and the contributions show beside each other. */
export function ResultStep({ draft }: { draft: BudgetDraft }) {
  const { values, preview } = draft;
  const inputs = values.components.map((c) => ({ standardUncertainty: c.standardUncertainty, sensitivity: c.sensitivity }));
  return (
    <div className="space-y-3">
      <Button type="button" size="sm" variant="secondary" disabled={preview.isPending} onClick={() => preview.mutate(previewBody(values))} data-testid="budget-compute">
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
  );
}

/** Calibration evidence, further evidence, when the budget takes effect, its next review and a note. */
export function EvidenceStep({ draft, timezone }: { draft: BudgetDraft; timezone: string }) {
  const { values, set } = draft;
  return (
    <div className="space-y-4">
      <div className={ROW}>
        <FormField id="budgetCalibration" label="Calibration evidence" className="w-80">
          <Input id="budgetCalibration" placeholder="Calibration certificates, test reports" value={values.calibrationRef} onChange={(e) => set('calibrationRef', e.target.value)} />
        </FormField>
        <FormField id="budgetEvidence" label="Further evidence (optional)" className="w-80">
          <Input id="budgetEvidence" value={values.evidenceRef} onChange={(e) => set('evidenceRef', e.target.value)} />
        </FormField>
      </div>
      <div className={ROW}>
        <DateTimeInput label="Takes effect" compact value={values.effectiveFrom} timeZone={timezone} onChange={(v) => set('effectiveFrom', v)} />
        <DateTimeInput label="Next review" compact value={values.reviewDueAt} timeZone={timezone} onChange={(v) => set('reviewDueAt', v)} />
      </div>
      <FormField id="budgetNotes" label="Note (optional)" className="max-w-xl">
        <Textarea id="budgetNotes" rows={2} value={values.notes} onChange={(e) => set('notes', e.target.value)} />
      </FormField>
    </div>
  );
}
