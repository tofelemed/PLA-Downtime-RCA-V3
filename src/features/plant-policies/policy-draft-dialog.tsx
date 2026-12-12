import { useState, type ReactNode } from 'react';
import { useCreatePolicyDraft } from '@/api/v2/queries/plant-policies';
import type { PlantPolicyKind } from '@/api/v2/types/plant-policies';
import { Button } from '@/features/ux-kit/controls/button';
import { Textarea } from '@/components/ui/textarea';
import { Field } from '@/features/integration-console/components/field';
import { BackdateOverlapList } from '@/features/policy-backdate/backdate-overlap-list';
import { backdateBodyOf, backdateErrors, EMPTY_BACKDATE, type BackdateErrors } from '@/features/policy-backdate/backdate-model';
import { CommissioningBackdateFields } from '@/features/policy-backdate/commissioning-backdate-fields';
import { EditorSheet } from '@/features/ux-kit/editor-sheet';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { FormPart } from '@/features/ux-kit/form-part';
import type { FormBinding } from './fields/field-controls';
import { CoverageGateFields } from './fields/coverage-gate-fields';
import { MonthCloseFields } from './fields/month-close-fields';
import { OeeCoreFields } from './fields/oee-core-fields';
import { SlaFields } from './fields/sla-fields';
import { ToleranceFields } from './fields/tolerance-fields';
import { WorkReminderFields } from './fields/work-reminder-fields';
import type { Body } from './model/policy-body';
import { initialPolicyForm, policyCreateBody, policyFormErrors, type FormErrors } from './model/policy-form';
import { POLICY_KINDS } from './model/policy-kinds';

function KindFields({ kind, form }: { kind: PlantPolicyKind; form: FormBinding }): ReactNode {
  switch (kind) {
    case 'month_close':
      return <MonthCloseFields form={form} />;
    case 'reconciliation_sla':
      return <SlaFields form={form} />;
    case 'coverage_gate':
      return <CoverageGateFields form={form} />;
    case 'reconciliation_tolerance':
      return <ToleranceFields form={form} />;
    case 'oee_policy':
      return <OeeCoreFields form={form} />;
    case 'rca_policy':
      return null;
    case 'work_reminders':
      return <WorkReminderFields form={form} />;
  }
}

interface DraftProps {
  kind: PlantPolicyKind;
  /** the body of the version in force the draft starts from */
  base: Body;
  unitId: string | null;
  onDone: () => void;
}

/** The draft, its client checks, the commissioning backdate and the save. */
function usePolicyDraft({ kind, base, unitId, onDone }: DraftProps) {
  const create = useCreatePolicyDraft(kind);
  const [form, setForm] = useState(() => initialPolicyForm(kind, base, unitId));
  const [errors, setErrors] = useState<FormErrors>({});
  const [backdate, setBackdate] = useState(EMPTY_BACKDATE);
  const [backdateProblems, setBackdateProblems] = useState<BackdateErrors>({});
  const binding: FormBinding = { fields: form.fields, errors, set: (name, value) => setForm((f) => ({ ...f, fields: { ...f.fields, [name]: value } })) };
  const save = () => {
    const found = policyFormErrors(kind, form);
    const backdateFound = backdateErrors(backdate);
    setErrors(found);
    setBackdateProblems(backdateFound);
    if (Object.keys(found).length > 0 || Object.keys(backdateFound).length > 0) return;
    create.submit({ ...policyCreateBody(kind, form), ...backdateBodyOf(backdate) }).then(onDone, () => undefined);
  };
  const setNotes = (notes: string) => setForm((f) => ({ ...f, notes }));
  return { create, form, binding, backdate, setBackdate, backdateProblems, save, setNotes };
}

/** The draft form inside the sheet: the kind's fields, a note, the commissioning backdate, the refusal and the save. */
function PolicyDraftForm(props: DraftProps) {
  const draft = usePolicyDraft(props);
  return (
    <div className="space-y-4" data-testid="policy-draft-form">
      <KindFields kind={props.kind} form={draft.binding} />
      <FormPart title="Why this version">
        <Field id="policy-notes" label="Note" hint="Shown in the version history" className="sm:col-span-2">
          <Textarea id="policy-notes" maxLength={2000} value={draft.form.notes} onChange={(event) => draft.setNotes(event.target.value)} data-testid="policy-notes" />
        </Field>
      </FormPart>
      <FormPart title="Effective from" hint="When it is approved, unless a past commissioning date is given.">
        <div className="sm:col-span-2">
          <CommissioningBackdateFields idPrefix="policy" value={draft.backdate} onChange={draft.setBackdate} errors={draft.backdateProblems} takesEffect="approval" />
        </div>
      </FormPart>
      {draft.create.error !== null && <FriendlyErrorAlert error={draft.create.error} title="The draft was not saved" />}
      <BackdateOverlapList error={draft.create.error} />
      <div className="flex justify-end gap-2 border-t pt-4">
        <Button variant="outline" onClick={props.onDone}>
          Cancel
        </Button>
        <Button onClick={draft.save} disabled={draft.create.isPending} data-testid="policy-save">
          Save draft
        </Button>
      </div>
    </div>
  );
}

export interface PolicyDraftDialogProps extends DraftProps {
  open: boolean;
}

/** "New version" of a plant rule in a side sheet; it comes into force once another approver approves it. */
export function PolicyDraftDialog({ open, ...props }: PolicyDraftDialogProps) {
  const label = POLICY_KINDS[props.kind].label;
  return (
    <EditorSheet open={open} onOpenChange={(next) => !next && props.onDone()} title={`New version: ${label}`} description="Starts from the version in force. Nothing changes until another approver approves it.">
      {open && <PolicyDraftForm {...props} />}
    </EditorSheet>
  );
}
