import { useId, useState } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import { Label } from '@/components/ui/label';
import { usePostingDecision } from '@/api/v2/queries/restatement';
import type { PostingTreatment, RestatementView } from '@/api/v2/types/restatement';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';
import { DatePickerField } from '@/features/ux-kit/date-inputs';
import { DateInput } from '@/features/ux-kit/date-inputs/date-input';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { formatShortDate, useCalendarPreference } from '@/lib/dates';
import { POSTING_TREATMENT_LABELS, POSTING_TREATMENT_OPTIONS } from '../model/restatement-labels';

const TREATMENTS: PostingTreatment[] = ['correction', 'estimate_change', 'other_adjustment', 'no_posting'];
/** the 40 px field height of the date entry beside it (design system §7), so the labels share a line */
const SELECT = 'h-8 rounded-md border border-input bg-background px-2 text-[13px] max-md:h-10';

export interface PostingFormProps {
  data: RestatementView;
  /** opt-in (owner 13 Dec 2026, dates from a calendar only): the date is picked from the calendar, never typed */
  calendarOnly?: boolean;
}

interface PostingDateProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  fallbackDate: string;
  calendarOnly: boolean;
}

/** The posting date: the plant-format entry with its calendar button, or (opt-in) the calendar alone under its label. */
function PostingDate({ id, value, onChange, fallbackDate, calendarOnly }: PostingDateProps) {
  if (!calendarOnly) return <DateInput id={id} label="Posting date" value={value} onChange={onChange} required textEntry calendarPicker={{ fallbackDate }} />;
  return (
    <div className="space-y-1">
      <span className="block text-sm font-medium leading-5">Posting date</span>
      <DatePickerField label="Posting date" value={value} onChange={onChange} fallbackDate={fallbackDate} testId="posting-date" />
    </div>
  );
}

/**
 * Finance's posting date and treatment of an undecided restatement (decided once: the server refuses a second decision).
 * The date is the plant-format entry with its calendar button, opening on the operational date, on the period page and
 * in Approvals alike (X25); both labels sit above their fields (UI review 10.15).
 */
export function PostingForm({ data, calendarOnly = false }: PostingFormProps) {
  const command = usePostingDecision();
  const id = useId();
  const [postingDate, setPostingDate] = useState('');
  const [treatment, setTreatment] = useState<PostingTreatment>('correction');
  const pref = useCalendarPreference();
  const save = () => command.submit({ periodId: data.periodId, revision: data.revision, postingDate, treatment });
  return (
    <div className="flex flex-wrap items-end gap-3 text-sm" data-testid="posting-form">
      <PostingDate id={`${id}-date`} value={postingDate} onChange={setPostingDate} fallbackDate={data.operationalEffectiveDate} calendarOnly={calendarOnly} />
      <div className="space-y-1">
        {/* leading-5: the 20 px line of the inline date label beside it, so the two labels share a line */}
        <Label htmlFor={`${id}-treatment`} className="block leading-5">
          Treatment
        </Label>
        <select id={`${id}-treatment`} className={SELECT} value={treatment} onChange={(e) => setTreatment(e.target.value as PostingTreatment)} data-testid="posting-treatment">
          {TREATMENTS.map((t) => (
            <option key={t} value={t}>
              {POSTING_TREATMENT_OPTIONS[t]}
            </option>
          ))}
        </select>
      </div>
      <ConfirmDialog
        trigger={
          <Button disabled={!postingDate || command.isPending} aria-describedby={postingDate ? undefined : `${id}-reason`} data-testid="posting-save">
            Save posting…
          </Button>
        }
        title="Save this posting decision?"
        description={`Posting date ${formatShortDate(postingDate, pref)}, treatment: ${POSTING_TREATMENT_LABELS[treatment]}. The decision is final: a later change needs a new restatement.`}
        confirmLabel="Save posting"
        onConfirm={save}
      />
      <DisabledReason id={`${id}-reason`} reason={postingDate ? null : 'Choose the posting date first.'} />
      {command.error ? <FriendlyErrorAlert error={command.error} /> : null}
    </div>
  );
}
