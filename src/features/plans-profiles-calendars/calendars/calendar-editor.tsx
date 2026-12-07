import type { WeekStart } from '@/api/v2/types/administration';
import { useId } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { CalendarVersionView } from '@/api/v2/types/calendars';
import { DateInput } from '@/features/ux-kit/date-inputs';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { FormPart } from '@/features/ux-kit/form-part';
import { Section } from '@/features/ux-kit/page-layout';
import { useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';
import { plantToday } from '@/lib/dates/zoned-time';
import { FormField } from '../components/form-field';
import type { CalendarEditorState } from '../hooks/use-calendar-editor';
import type { CalendarDraft } from '../model/calendar-draft';
import { detailsHelp } from '../model/calendar-help';
import { ExclusionsEditor } from './exclusions-editor';
import { HolidaysEditor } from './holidays-editor';
import { ShiftTemplatesEditor } from './shift-templates-editor';
import { TimezoneInput } from './timezone-input';

export interface CalendarEditorProps {
  editor: CalendarEditorState;
  /** the stored draft, or null on `/new` */
  version: CalendarVersionView | null;
  /** the plant zone: an empty date's calendar opens on the plant today */
  plantZone: string;
  weekStart: WeekStart;
  onSaved: (version: CalendarVersionView) => void;
  /** Cancel's target: the calendars list as the user left it */
  cancelTo: string;
}

const NOTHING_TO_SAVE = 'Nothing to save yet.';

/** The calendar buttons of the effective dates: an empty field opens on the plant today in the calendar's zone, "to" on "from". */
function pickersOf(draft: CalendarDraft, plantZone: string) {
  const today = plantToday(draft.timezone || plantZone);
  return { from: { fallbackDate: today }, to: { fallbackDate: draft.effectiveFrom || today } };
}

/** The Calendar part (ruling 18): time zone, production day start, effective from and to, at 40 px. */
function CalendarFields({ editor, plantZone }: { editor: CalendarEditorState; plantZone: string }) {
  const { draft, errors } = editor;
  const pickers = pickersOf(draft, plantZone);
  const set = <K extends keyof CalendarDraft>(key: K, value: CalendarDraft[K]) => editor.setDraft({ ...draft, [key]: value });
  return (
    <>
      <FormField id="calTimezone" label="Time zone" error={errors.timezone} required>
        <TimezoneInput id="calTimezone" value={draft.timezone} onChange={(v) => set('timezone', v)} />
      </FormField>
      <FormField id="calDayStart" label="Production day starts at" hint="Start of each production day, on the calendar’s clock" error={errors.operationalDayStart} required>
        <Input id="calDayStart" value={draft.operationalDayStart} placeholder="06:00" onChange={(e) => set('operationalDayStart', e.target.value)} />
      </FormField>
      <DateInput id="calFrom" label="Effective from" textEntry calendarPicker={pickers.from} value={draft.effectiveFrom} required error={errors.effectiveFrom} onChange={(v) => set('effectiveFrom', v)} />
      <div className="space-y-1">
        <DateInput id="calTo" label="Effective to" textEntry calendarPicker={pickers.to} value={draft.effectiveTo} error={errors.effectiveTo} onChange={(v) => set('effectiveTo', v)} />
        <p className="text-xs text-muted-foreground">The calendar stops before this production day.</p>
      </div>
    </>
  );
}

/** "Save draft" (the card's one primary, its reason beside it while nothing changed) and "Cancel" (ruling 18). */
function EditorButtons({ editor, onSaved, cancelTo }: Pick<CalendarEditorProps, 'editor' | 'onSaved' | 'cancelTo'>) {
  const reasonId = useId();
  const reason = editor.dirty ? null : NOTHING_TO_SAVE;
  const save = async () => {
    const saved = await editor.save();
    if (saved) onSaved(saved);
  };
  return (
    <div className="flex flex-wrap items-center gap-2 border-t pt-4">
      <Button onClick={() => void save()} disabled={editor.saving || !editor.dirty} aria-describedby={reason ? reasonId : undefined} data-testid="calendar-save">
        Save draft
      </Button>
      <Button asChild variant="outline">
        <Link to={cancelTo} data-testid="calendar-cancel">
          Cancel
        </Link>
      </Button>
      <DisabledReason id={reasonId} reason={reason} />
    </div>
  );
}

/**
 * A draft's Details card (page 52 rulings 18, 19): titled parts Calendar · Shifts · Holidays · Exclusions at 40 px,
 * then "Save draft" and "Cancel". Leaving with unsaved edits asks first; a refused save is the red alert on the page.
 */
export function CalendarEditor({ editor, version, plantZone, weekStart, onSaved, cancelTo }: CalendarEditorProps) {
  const { draft, errors } = editor;
  useUnsavedChangesGuard(editor.edited);
  const set = <K extends keyof CalendarDraft>(key: K, value: CalendarDraft[K]) => editor.setDraft({ ...draft, [key]: value });
  return (
    <div data-state={version?.state ?? 'new'}>
      <Section framed title="Details" help={detailsHelp()}>
        <div className="space-y-4">
          <FormPart title="Calendar">
            <CalendarFields editor={editor} plantZone={plantZone} />
          </FormPart>
          <FormPart title="Shifts">
            <ShiftTemplatesEditor rows={draft.templates} errors={errors} weekStart={weekStart} onChange={(rows) => set('templates', rows)} />
          </FormPart>
          <FormPart title="Holidays">
            <HolidaysEditor rows={draft.holidays} errors={errors} onChange={(rows) => set('holidays', rows)} />
          </FormPart>
          <FormPart title="Exclusions" hint={`On the calendar’s clock (${draft.timezone || 'UTC'}).`}>
            <ExclusionsEditor rows={draft.exclusions} timezone={draft.timezone} errors={errors} onChange={(rows) => set('exclusions', rows)} />
          </FormPart>
          <EditorButtons editor={editor} onSaved={onSaved} cancelTo={cancelTo} />
        </div>
      </Section>
    </div>
  );
}
