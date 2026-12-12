import { useEffect, useId, useState } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { FactList } from './fact-list';
import { NO_CHANGE_REASON, WEEK_START_CHOICES, weekStartLabel } from './week-start-choices';

export interface WeekStartFormProps {
  saved: string;
  canEdit: boolean;
  pending: boolean;
  error: unknown;
  onSave: (weekStart: string) => void;
}

/**
 * DT-10: the first day of the plant's reporting week, any of the seven days — weekly trends and reports group
 * the seven days from it. Which days are worked is set by the shift calendar, not here. Read-only users see
 * the day as text (why: in the card's help); a disabled Save says why beside it (page 62 rulings 5, 6).
 */
export function WeekStartForm({ saved, canEdit, pending, error, onSave }: WeekStartFormProps) {
  const [draft, setDraft] = useState(saved);
  const reasonId = useId();
  useEffect(() => setDraft(saved), [saved]);
  // read only: a row of the card's label/value list, as the other cards' facts (UI review 62.4)
  if (!canEdit) return <FactList testId="week-start-value" facts={[['First day of the week', weekStartLabel(saved)]]} />;
  const unchanged = draft === saved;
  return (
    <div className="space-y-3">
      <RadioGroup value={draft} onValueChange={setDraft} aria-label="First day of the week" className="grid gap-2">
        {WEEK_START_CHOICES.map((choice) => (
          <div key={choice.value} className="flex items-center gap-2">
            <RadioGroupItem id={`week-${choice.value}`} value={choice.value} aria-describedby={`week-${choice.value}-hint`} />
            <Label htmlFor={`week-${choice.value}`} className="font-normal">{choice.label}</Label>
            <span id={`week-${choice.value}-hint`} className="text-sm text-muted-foreground">({choice.hint})</span>
          </div>
        ))}
      </RadioGroup>
      {error ? <FriendlyErrorAlert error={error} /> : null}
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={() => onSave(draft)} disabled={unchanged || pending} aria-describedby={unchanged ? reasonId : undefined} data-testid="save-week-start">
          {pending ? 'Saving…' : 'Save'}
        </Button>
        <DisabledReason id={reasonId} reason={unchanged ? NO_CHANGE_REASON : null} />
      </div>
    </div>
  );
}
