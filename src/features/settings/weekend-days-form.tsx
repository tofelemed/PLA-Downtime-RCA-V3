import { useEffect, useId, useState } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { FactList } from './fact-list';
import { NO_CHANGE_REASON } from './week-start-choices';
import { weekendError, weekendWords } from './weekend-days';
import { WeekendDaysField } from './weekend-days-field';

export interface WeekendDaysFormProps {
  saved: readonly number[];
  canEdit: boolean;
  pending: boolean;
  error: unknown;
  onSave: (weekendDays: number[]) => void;
}

const sameDays = (a: readonly number[], b: readonly number[]) => a.length === b.length && a.every((day) => b.includes(day));

/**
 * Task 1.6 (A19): the plant's weekend days, read by reports and month close (a change moves the close deadlines of
 * months not yet closed). At least one working day stays; no weekend at all is allowed. Read-only users see the days
 * as text; a disabled Save says why beside it (page 62 rulings 5, 6).
 */
export function WeekendDaysForm({ saved, canEdit, pending, error, onSave }: WeekendDaysFormProps) {
  const [draft, setDraft] = useState<number[]>([...saved]);
  const reasonId = useId();
  const savedKey = saved.join(',');
  useEffect(() => setDraft(savedKey ? savedKey.split(',').map(Number) : []), [savedKey]);
  if (!canEdit) return <FactList testId="weekend-days-value" facts={[['Weekend days', weekendWords(saved)]]} />;
  const unchanged = sameDays(draft, saved);
  const refused = weekendError(draft);
  return (
    <div className="space-y-3">
      <WeekendDaysField value={draft} onChange={setDraft} disabled={pending} />
      {error ? <FriendlyErrorAlert error={error} /> : null}
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={() => onSave(draft)} disabled={unchanged || Boolean(refused) || pending} aria-describedby={unchanged ? reasonId : undefined} data-testid="save-weekend-days">
          {pending ? 'Saving…' : 'Save'}
        </Button>
        <DisabledReason id={reasonId} reason={unchanged ? NO_CHANGE_REASON : null} />
      </div>
    </div>
  );
}
