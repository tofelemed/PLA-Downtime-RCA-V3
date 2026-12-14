import type { WeekStart } from '@/api/v2/types/administration';
import { Input } from '@/features/ux-kit/controls/input';
import { DateInput } from '@/features/ux-kit/date-inputs';
import { ReadOnlyField } from '@/features/master-data/components/read-only-field';
import { FormPart } from '@/features/ux-kit/form-part';
import { plantToday } from '@/lib/dates/zoned-time';
import { FormField } from '../components/form-field';
import type { CalendarEditorState } from '../hooks/use-calendar-editor';
import type { CalendarDraft } from '../model/calendar-draft';
import { ExclusionsEditor } from './exclusions-editor';
import { HolidaysEditor } from './holidays-editor';
import { ShiftTemplatesEditor } from './shift-templates-editor';

export interface CalendarStepProps {
  editor: CalendarEditorState;
  /** the plant zone: an empty date's calendar opens on the plant today */
  plantZone: string;
}

/** The calendar buttons of the effective dates: an empty field opens on the plant today in the calendar's zone, "to" on "from". */
function pickersOf(draft: CalendarDraft, plantZone: string) {
  const today = plantToday(draft.timezone || plantZone);
  return { from: { fallbackDate: today }, to: { fallbackDate: draft.effectiveFrom || today } };
}

const setter = (editor: CalendarEditorState) => <K extends keyof CalendarDraft>(key: K, value: CalendarDraft[K]) => editor.setDraft({ ...editor.draft, [key]: value });

/**
 * Step "Calendar" (owner 14 Dec 2026): whose calendar it is and its time zone (read-only, P8 8.2c), the production day
 * start the version owns, and the production days it covers. Hints sit on hover, not under the fields.
 */
export function CalendarStep({ editor, plantZone, calendarName }: CalendarStepProps & { calendarName: string }) {
  const { draft, errors } = editor;
  const pickers = pickersOf(draft, plantZone);
  const set = setter(editor);
  return (
    <div className="grid gap-4 sm:grid-cols-2" data-testid="calendar-step-calendar">
      <ReadOnlyField label="Calendar" value={calendarName} />
      <ReadOnlyField label="Time zone" value={draft.timezone} />
      <FormField id="calDayStart" label="Production day starts at" error={errors.operationalDayStart} required>
        <Input id="calDayStart" className="w-24" title="Start of each production day, on the calendar’s clock" value={draft.operationalDayStart} placeholder="06:00" onChange={(e) => set('operationalDayStart', e.target.value)} />
      </FormField>
      <div className="hidden sm:block" aria-hidden="true" />
      <DateInput id="calFrom" label="Effective from" textEntry calendarPicker={pickers.from} value={draft.effectiveFrom} required error={errors.effectiveFrom} onChange={(v) => set('effectiveFrom', v)} />
      <div title="The calendar stops before this production day.">
        <DateInput id="calTo" label="Effective to" textEntry calendarPicker={pickers.to} value={draft.effectiveTo} error={errors.effectiveTo} onChange={(v) => set('effectiveTo', v)} />
      </div>
    </div>
  );
}

/** Step "Shifts": each shift's name, start, end and days, in the plant week order (ruling 19). */
export function ShiftsStep({ editor, weekStart }: { editor: CalendarEditorState; weekStart: WeekStart }) {
  const set = setter(editor);
  return <ShiftTemplatesEditor rows={editor.draft.templates} errors={editor.errors} weekStart={weekStart} onChange={(rows) => set('templates', rows)} />;
}

/** Step "Holidays & exclusions": the holidays, then the exclusions on the calendar's clock (named in the part's title). */
export function DaysStep({ editor }: { editor: CalendarEditorState }) {
  const { draft, errors } = editor;
  const set = setter(editor);
  return (
    <div className="space-y-4">
      <FormPart title="Holidays">
        <HolidaysEditor rows={draft.holidays} errors={errors} onChange={(rows) => set('holidays', rows)} />
      </FormPart>
      <FormPart title={`Exclusions (${draft.timezone || 'UTC'})`}>
        <ExclusionsEditor rows={draft.exclusions} timezone={draft.timezone} errors={errors} onChange={(rows) => set('exclusions', rows)} />
      </FormPart>
    </div>
  );
}
