import { Link } from 'react-router-dom';
import { Button } from '@/features/ux-kit/controls/button';
import { Input } from '@/features/ux-kit/controls/input';
import { Textarea } from '@/components/ui/textarea';
import type { PeriodAdjustmentView, PeriodDetailView } from '@/api/v2/types/periods';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { ADJUSTMENT_MESSAGES, FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { FormField } from '@/features/ux-kit/form-field';
import { FormPart } from '@/features/ux-kit/form-part';
import { useProductNames } from '@/features/ux-kit/labels';
import { Section } from '@/features/ux-kit/page-layout';
import { useCalendarPreference } from '@/lib/dates';
import { ADJUSTMENT_FIELDS, noProductReason, productOptions, sliceWindowText } from '../model/adjustment-form';
import { adjustmentFormHelp } from '../model/adjustment-help';
import { AdjustmentCorrectionPart } from './adjustment-correction-part';
import { AdjustmentWindowPart } from './adjustment-window-part';
import { useAdjustmentForm, type AdjustmentFormState } from './use-adjustment-form';
import type { PeriodEntryState } from '../model/period-entry-state';

export interface AdjustmentFormProps {
  period: PeriodDetailView;
  timezone: string;
  backTo: string;
  /** the period page's navigation state, handed back by Cancel (page 11 ruling 12) */
  backState?: PeriodEntryState;
  onSaved: (saved: PeriodAdjustmentView) => void;
}

const SAVE_REASON_ID = 'adjustment-save-reason';

/** "Reason and evidence": the reason across both columns, the evidence under it with its example as placeholder. */
function ReasonPart({ form }: { form: AdjustmentFormState }) {
  const { values, errors, set } = form;
  return (
    <FormPart title="Reason and evidence">
      <FormField id="adjReason" label="Reason" required error={errors.reason} className="sm:col-span-2">
        <Textarea id="adjReason" rows={2} value={values.reason} onChange={(e) => set('reason', e.target.value)} />
      </FormField>
      <FormField id="adjEvidence" label="Evidence" required error={errors.evidenceRef}>
        <Input id="adjEvidence" placeholder="Ticket, report or sample number" value={values.evidenceRef} onChange={(e) => set('evidenceRef', e.target.value)} />
      </FormField>
    </FormPart>
  );
}

interface FormActionsProps {
  pending: boolean;
  /** why the proposal cannot run at all (no product in the period); null when it can */
  blocked: string | null;
  back: { to: string; state?: PeriodEntryState };
  onSave: () => void;
}

/** "Propose adjustment" (primary; "Proposing…" while it runs, disabled with its reason) and "Cancel" (ruling 10). */
function FormActions({ pending, blocked, back, onSave }: FormActionsProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button onClick={onSave} disabled={pending || blocked !== null} aria-describedby={blocked ? SAVE_REASON_ID : undefined} data-testid="adjustment-save">
        {pending ? 'Proposing…' : 'Propose adjustment'}
      </Button>
      <Button asChild variant="outline">
        <Link to={back.to} state={back.state}>
          Cancel
        </Link>
      </Button>
      <DisabledReason id={SAVE_REASON_ID} reason={blocked} />
    </div>
  );
}

/**
 * Propose a correction of one product's measured actuals in the period (page 11 rulings 5–11): one card with one help
 * button, three titled parts (Correction · Reason and evidence · Measurement window), the refusal under the server's
 * reason in this form's words, then the two buttons. Fields, ids, defaults, checks and the payload are unchanged.
 */
export function AdjustmentForm({ period, timezone, backTo, backState, onSaved }: AdjustmentFormProps) {
  const { state: form, propose, save } = useAdjustmentForm(period, onSaved);
  const products = useProductNames();
  const display = { timeZone: timezone, ...useCalendarPreference() };
  const chosen = period.slices.find((s) => s.id === form.values.sliceId);
  return (
    <Section framed title="Actuals adjustment" help={adjustmentFormHelp()} attributes={{ 'data-testid': 'adjustment-form' }}>
      <div className="space-y-4">
        <div className="space-y-4">
          <AdjustmentCorrectionPart form={form} options={productOptions(period.slices, products.nameOf, display)} uom={chosen?.quantityUom ?? null} />
          <ReasonPart form={form} />
          <AdjustmentWindowPart form={form} timezone={timezone} hint={chosen ? `Within ${sliceWindowText(chosen, display)}` : undefined} />
        </div>
        {propose.error !== null && <FriendlyErrorAlert error={propose.error} context={ADJUSTMENT_MESSAGES} fields={ADJUSTMENT_FIELDS} />}
        <FormActions pending={propose.isPending} blocked={noProductReason(period.slices)} back={{ to: backTo, state: backState }} onSave={() => void save()} />
      </div>
    </Section>
  );
}
