import { Link } from 'react-router-dom';
import { Button } from '@/features/ux-kit/controls/button';
import type { LotDispositionView, PeriodDetailView } from '@/api/v2/types/periods';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { DISPOSITION_MESSAGES, FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { Section } from '@/features/ux-kit/page-layout';
import { noProductReason, type DispositionFormValues } from '../model/disposition-form';
import { DISPOSITION_FIELDS } from '../model/disposition-fields';
import { dispositionHelp } from '../model/disposition-help';
import type { PeriodEntryState } from '../model/period-entry-state';
import { DispositionFields } from './disposition-fields';
import { useDispositionForm } from './use-disposition-form';

export interface DispositionFormProps {
  period: PeriodDetailView;
  timezone: string;
  backTo: string;
  /** the period page's navigation state, handed back by Cancel (page 12 ruling 14) */
  backState?: PeriodEntryState;
  onSaved: (saved: LotDispositionView) => void;
  /** pre-filled values, e.g. a correction of an approved disposition (`correctionOf`) */
  initial?: DispositionFormValues;
}

const SAVE_REASON_ID = 'disposition-save-reason';

interface FormActionsProps {
  pending: boolean;
  correction: boolean;
  /** why nothing can be recorded at all (no product in the period); null when it can */
  blocked: string | null;
  back: { to: string; state?: PeriodEntryState };
  onSave: () => void;
}

/** "Record disposition" / "Propose the correction" (primary; "Recording…" / "Proposing…" while it runs) and "Cancel" (rulings 9, 15). */
function FormActions({ pending, correction, blocked, back, onSave }: FormActionsProps) {
  const idle = correction ? 'Propose the correction' : 'Record disposition';
  const busy = correction ? 'Proposing…' : 'Recording…';
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button onClick={onSave} disabled={pending || blocked !== null} aria-describedby={blocked ? SAVE_REASON_ID : undefined} data-testid="disposition-save">
        {pending ? busy : idle}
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
 * SME E3 (page 12 rulings 5–15): what became of (part of) a lot made on the period's unit — or a recovery of reprocessed
 * material — with its production interval (the actuals align to it, not to the lab release) and evidence. One card
 * with one help button, three titled parts, the refusal under the server's reason in this form's words, then the two
 * buttons. Fields, ids, defaults, checks and the payload are unchanged.
 */
export function DispositionForm({ period, timezone, backTo, backState, onSaved, initial }: DispositionFormProps) {
  const { state: form, uom, propose, save } = useDispositionForm(period, initial, onSaved);
  const correction = Boolean(form.values.supersedesId);
  return (
    <Section framed title="Product disposition" help={dispositionHelp({ correction })} attributes={{ 'data-testid': 'disposition-form' }}>
      <div className="space-y-4">
        <DispositionFields form={form} period={period} timezone={timezone} uom={uom} />
        {propose.error !== null && <FriendlyErrorAlert error={propose.error} context={DISPOSITION_MESSAGES} fields={DISPOSITION_FIELDS} />}
        <FormActions pending={propose.isPending} correction={correction} blocked={noProductReason(period.slices)} back={{ to: backTo, state: backState }} onSave={() => void save()} />
      </div>
    </Section>
  );
}
