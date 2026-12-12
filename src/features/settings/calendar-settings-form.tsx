import { useEffect, useId, useState } from 'react';
import { toast } from '@/hooks/use-toast';
import { Button } from '@/features/ux-kit/controls/button';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { formatDateTime, isCalendarSystem, isDigitSystem, type CalendarPreference } from '@/lib/dates';
import { FactList } from './fact-list';
import { useSaveDisplaySettings } from './use-tenant-display-settings';
import { NO_CHANGE_REASON } from './week-start-choices';

interface Choice<T extends string> {
  value: T;
  label: string;
  hint: string;
}

const CALENDARS: ReadonlyArray<Choice<CalendarPreference['calendar']>> = [
  { value: 'gregorian', label: 'Gregorian', hint: 'e.g. 2026-10-12' },
  { value: 'persian', label: 'Persian (Jalali / Shamsi)', hint: 'e.g. 1405/07/20' },
];
const DIGITS: ReadonlyArray<Choice<CalendarPreference['digits']>> = [
  { value: 'latin', label: 'Latin digits', hint: '0123456789' },
  { value: 'persian', label: 'Persian digits', hint: '۰۱۲۳۴۵۶۷۸۹' },
];

function ChoiceGroup<T extends string>(props: { name: string; legend: string; choices: ReadonlyArray<Choice<T>>; value: T; onChange: (value: string) => void }) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">{props.legend}</legend>
      <RadioGroup value={props.value} onValueChange={props.onChange} aria-label={props.legend}>
        {props.choices.map((choice) => (
          <div key={choice.value} className="flex items-center gap-2">
            <RadioGroupItem id={`${props.name}-${choice.value}`} value={choice.value} />
            <Label htmlFor={`${props.name}-${choice.value}`} className="font-normal">
              {choice.label} <span className="text-muted-foreground">({choice.hint})</span>
            </Label>
          </div>
        ))}
      </RadioGroup>
    </fieldset>
  );
}

const previewOf = (timeZone: string, value: CalendarPreference) => formatDateTime(new Date().toISOString(), { timeZone, ...value, withZone: false });

function Preview({ timeZone, value }: { timeZone: string; value: CalendarPreference }) {
  return (
    <p className="text-sm">
      <span className="text-muted-foreground">Preview: </span>
      <span data-testid="calendar-preview">{previewOf(timeZone, value)}</span>
    </p>
  );
}

/**
 * The saved setting as text, for users who may not change it (why: in the card's help, page 62 ruling 5): calendar
 * system, digits and the preview as rows of one label/value list (UI review 62.4).
 */
function ReadOnlyDisplay({ saved, timeZone }: { saved: CalendarPreference; timeZone: string }) {
  const label = <T extends string>(choices: ReadonlyArray<Choice<T>>, value: T) => choices.find((c) => c.value === value)?.label ?? value;
  return (
    <FactList
      testId="calendar-settings-read-only"
      facts={[
        ['Calendar system', label(CALENDARS, saved.calendar)],
        ['Digits', label(DIGITS, saved.digits)],
        ['Preview', <span key="preview" data-testid="calendar-preview">{previewOf(timeZone, saved)}</span>],
      ]}
    />
  );
}

export interface CalendarSettingsFormProps {
  saved: CalendarPreference;
  timeZone: string;
  canEdit: boolean;
}

/** Calendar system and digits of the plant, with a live preview; saving needs `canManagePlantSettings`; a disabled Save says why (ruling 6). */
export function CalendarSettingsForm({ saved, timeZone, canEdit }: CalendarSettingsFormProps) {
  const [draft, setDraft] = useState<CalendarPreference>(saved);
  useEffect(() => setDraft(saved), [saved]);
  const save = useSaveDisplaySettings();
  const reasonId = useId();
  if (!canEdit) return <ReadOnlyDisplay saved={saved} timeZone={timeZone} />;
  const dirty = draft.calendar !== saved.calendar || draft.digits !== saved.digits;
  const submit = () =>
    save.mutate(draft, { onSuccess: () => toast({ title: 'Plant settings saved', description: 'Dates now show in the chosen calendar.' }) });
  return (
    <div className="space-y-5">
      <ChoiceGroup name="calendar" legend="Calendar system" choices={CALENDARS} value={draft.calendar}
        onChange={(value) => isCalendarSystem(value) && setDraft((d) => ({ ...d, calendar: value }))} />
      <ChoiceGroup name="digits" legend="Digits" choices={DIGITS} value={draft.digits}
        onChange={(value) => isDigitSystem(value) && setDraft((d) => ({ ...d, digits: value }))} />
      <Preview timeZone={timeZone} value={draft} />
      {save.isError && <FriendlyErrorAlert error={save.error} />}
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={submit} disabled={!dirty || save.isPending} aria-describedby={dirty ? undefined : reasonId}>{save.isPending ? 'Saving…' : 'Save'}</Button>
        <Button variant="outline" onClick={() => setDraft(saved)} disabled={!dirty || save.isPending}>Discard changes</Button>
        <DisabledReason id={reasonId} reason={dirty ? null : NO_CHANGE_REASON} />
      </div>
    </div>
  );
}
