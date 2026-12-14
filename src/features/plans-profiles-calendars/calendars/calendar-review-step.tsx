import type { WeekStart } from '@/api/v2/types/administration';
import { RecordFacts, type RecordFact } from '@/features/master-data/plant-equipment/record-facts';
import { useCalendarPreference } from '@/lib/dates';
import type { Option } from '../components/native-select';
import type { CalendarEditorState } from '../hooks/use-calendar-editor';
import { effectiveFullText, shiftCountText } from '../model/calendar-dates';
import { daysListOf, daysWords } from '../model/calendar-days';
import type { CalendarDraft, TemplateRow } from '../model/calendar-draft';
import { CalendarPreviewPanel } from './calendar-preview-panel';

const countText = (count: number, one: string, many: string) => (count === 0 ? 'None' : `${count} ${count === 1 ? one : many}`);

/** "A 06:00–14:00 · Every day": one shift as the review lists it. */
function shiftLine(row: TemplateRow, weekStart: WeekStart): string {
  return `${row.name} ${row.startLocal}–${row.endLocal} · ${daysWords(daysListOf(row.days), weekStart)}`;
}

function useReviewFacts(draft: CalendarDraft, calendarName: string, weekStart: WeekStart): RecordFact[] {
  const pref = useCalendarPreference();
  const effective = draft.effectiveFrom ? effectiveFullText({ from: draft.effectiveFrom, to: draft.effectiveTo || null }, pref) : '';
  return [
    { label: 'Calendar', value: calendarName },
    { label: 'Time zone', value: draft.timezone },
    { label: 'Day starts', value: draft.operationalDayStart },
    { label: 'Effective', value: effective },
    { label: 'Shifts', value: shiftCountText(draft.templates.length) },
    { label: 'Holidays', value: countText(draft.holidays.length, 'holiday', 'holidays') },
    { label: 'Shift times', value: draft.templates.map((row) => shiftLine(row, weekStart)).join('\n'), wide: true },
    { label: 'Exclusions', value: countText(draft.exclusions.length, 'exclusion', 'exclusions') },
  ];
}

export interface CalendarReviewStepProps {
  editor: CalendarEditorState;
  calendarName: string;
  unitOptions: Option[];
  defaultUnitId: string;
  plantZone: string;
  weekStart: WeekStart;
}

/** Step "Review": the version as label and value rows, then the preview of the unsaved edits (nothing stored). */
export function CalendarReviewStep({ editor, calendarName, unitOptions, defaultUnitId, plantZone, weekStart }: CalendarReviewStepProps) {
  const facts = useReviewFacts(editor.draft, calendarName, weekStart);
  return (
    <div className="space-y-4" data-testid="calendar-review">
      <RecordFacts facts={facts} testId="calendar-review-facts" />
      <CalendarPreviewPanel candidate={editor.candidate} unitOptions={unitOptions} defaultUnitId={defaultUnitId} timezone={plantZone} weekStart={weekStart} />
    </div>
  );
}
