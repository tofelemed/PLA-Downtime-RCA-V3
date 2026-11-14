import { useState } from 'react';
import { useDraftLossAccountingVersion } from '@/api/v2/queries/loss-accounting';
import type { LossAccountingPolicyView } from '@/api/v2/types/loss-accounting';
import { Button } from '@/components/ui/button';
import { ConsoleRefusal } from '@/features/integration-console/components/console-refusal';
import { Field } from '@/features/integration-console/components/field';
import { NativeSelect } from '@/features/integration-console/components/native-select';
import { BackdateOverlapList } from '@/features/policy-backdate/backdate-overlap-list';
import { backdateBodyOf, backdateErrors, EMPTY_BACKDATE, type BackdateErrors } from '@/features/policy-backdate/backdate-model';
import { CommissioningBackdateFields } from '@/features/policy-backdate/commissioning-backdate-fields';
import { TimeInput } from '@/features/ux-kit/date-inputs';
import { FormPart } from '@/features/ux-kit/form-part';
import { hasUnsavedChanges, useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';
import { DeclaredFields } from './loss-accounting-declared-fields';
import { BASIS_OPTIONS, GRAIN_OPTIONS, initialLossAccountingForm, lossAccountingBody, lossAccountingErrors, withLossBasis, type LossAccountingFormErrors } from './loss-accounting-model';

/** The draft, its field problems and the commissioning backdate, with the save (validated first). */
function useLossDraft(base: LossAccountingPolicyView, onDone: () => void) {
  const draft = useDraftLossAccountingVersion();
  const [initial] = useState(() => initialLossAccountingForm(base));
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<LossAccountingFormErrors>({});
  const [backdate, setBackdate] = useState(EMPTY_BACKDATE);
  const [backdateProblems, setBackdateProblems] = useState<BackdateErrors>({});
  const set = <K extends keyof typeof values>(key: K, value: (typeof values)[K]) => setValues((v) => ({ ...v, [key]: value }));
  const save = () => {
    const found = lossAccountingErrors(values);
    const backdateFound = backdateErrors(backdate);
    setErrors(found);
    setBackdateProblems(backdateFound);
    if (Object.keys(found).length > 0 || Object.keys(backdateFound).length > 0) return;
    draft.submit({ ...lossAccountingBody(values, base), ...backdateBodyOf(backdate) }).then(onDone, () => undefined);
  };
  const dirty = hasUnsavedChanges({ values, backdate }, { values: initial, backdate: EMPTY_BACKDATE }, [draft.isPending]);
  return { draft, values, setValues, set, errors, backdate, setBackdate, backdateProblems, save, dirty };
}

/**
 * Drafts a new plant-wide loss accounting version, starting from the one in force, in titled parts at 40 px (page 62
 * ruling 9). It applies once production accounting or the manager approves it (never its author); the server checks
 * the rest and its refusal is shown as it is. The field meanings are in the sheet's one help.
 */
export function LossAccountingForm({ base, onDone }: { base: LossAccountingPolicyView; onDone: () => void }) {
  const form = useLossDraft(base, onDone);
  const { values, set, errors } = form;
  useUnsavedChangesGuard(form.dirty);
  return (
    <div className="space-y-4" data-testid="loss-accounting-form">
      <FormPart title="Accounting period">
        <Field id="loss-grain" label="Grain">
          <NativeSelect id="loss-grain" testId="loss-grain" size="form" value={values.grain} onChange={(v) => set('grain', v === 'day' ? 'day' : 'shift')} options={GRAIN_OPTIONS} />
        </Field>
        {values.grain === 'day' && (
          <Field id="loss-day-start" label="Day start" error={errors.dayStart} hint="Plant time, e.g. 00:00">
            <TimeInput id="loss-day-start" value={values.dayStart} onChange={(dayStart) => set('dayStart', dayStart)} data-testid="loss-day-start" />
          </Field>
        )}
      </FormPart>
      <FormPart title="Loss basis">
        <Field id="loss-basis" label="Loss basis">
          <NativeSelect id="loss-basis" testId="loss-basis" size="form" value={values.lossBasis} onChange={(v) => form.setValues(withLossBasis(values, v === 'declared' ? 'declared' : 'computed'))} options={BASIS_OPTIONS} />
        </Field>
        {values.lossBasis === 'declared' && <DeclaredFields values={values} errors={errors} set={set} />}
      </FormPart>
      <FormPart title="Effective from" hint="When it is approved, unless a past commissioning date is given.">
        <div className="sm:col-span-2">
          <CommissioningBackdateFields idPrefix="loss" value={form.backdate} onChange={form.setBackdate} errors={form.backdateProblems} takesEffect="approval" />
        </div>
      </FormPart>
      <ConsoleRefusal error={form.draft.error} />
      <BackdateOverlapList error={form.draft.error} />
      <div className="flex justify-end gap-2 border-t pt-4">
        <Button variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button onClick={form.save} disabled={form.draft.isPending} data-testid="loss-save">
          Save draft
        </Button>
      </div>
    </div>
  );
}
