import { useId, useState } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import { useCalendarPreview } from '@/api/v2/queries/calendars';
import type { WeekStart } from '@/api/v2/types/administration';
import type { CalendarPreviewView } from '@/api/v2/types/calendars';
import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { DatePickerField } from '@/features/ux-kit/date-inputs';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { DurationText } from '@/features/ux-kit/duration-text';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { formatShortDate } from '@/lib/dates/short-date';
import { useCalendarPreference, type CalendarPreference } from '@/lib/dates';
import { plantToday } from '@/lib/dates/zoned-time';
import type { Option } from '../components/native-select';
import { RefusalNotice } from '../components/refusal-notice';
import { TableCard } from '../components/table-card';
import type { PreviewCandidate } from '../hooks/use-calendar-editor';
import { shiftCountText } from '../model/calendar-dates';
import { previewHelp } from '../model/calendar-help';
import { isDstWarning, previewBlockedReason, previewChangesText, previewOffset, warningText } from '../model/calendar-preview';
import { CalendarPreviewTable } from './calendar-preview-table';

export interface CalendarPreviewPanelProps {
  /** the stored version, or the unsaved edits when there are any (`editor.candidate()`); null when the edits are invalid */
  candidate: () => PreviewCandidate | null;
  unitOptions: Option[];
  defaultUnitId: string;
  timezone: string;
  /** the plant's week start, already read by the page: the day calendars open on it at once */
  weekStart: WeekStart;
}

/** "Scheduled 3.0 d over 9 shifts (Asia/Tehran, +03:30) · No change from what is stored" — every figure the server's. */
function ResultLine({ view }: { view: CalendarPreviewView }) {
  const { number } = useNumberFormat();
  const offset = previewOffset(view);
  return (
    <p className="text-sm" data-testid="preview-scheduled" data-seconds={view.scheduledSeconds}>
      Scheduled <DurationText seconds={view.scheduledSeconds} /> over {shiftCountText(view.instances.length)} ({view.timezone}
      {offset ? `, ${offset}` : ''}) · {previewChangesText(view.diff, (n) => number(n))}
    </p>
  );
}

/** The server's warnings, clock changes first, one line each: the card's "!" (owner 14 Dec 2026), "Check before publishing". */
function warningLines(view: CalendarPreviewView | undefined, pref: CalendarPreference): string[] {
  if (!view || view.warnings.length === 0) return [];
  const ordered = [...view.warnings.filter(isDstWarning), ...view.warnings.filter((w) => !isDstWarning(w))];
  return ['Check before publishing:', ...ordered.map((w) => `${formatShortDate(w.localDate, pref)}${w.shiftName ? ` ${w.shiftName}` : ''}: ${warningText(w)}`)];
}

interface Choice<T> {
  value: T;
  set: (value: T) => void;
}

interface PreviewFiltersProps {
  unit: Choice<string>;
  unitOptions: Option[];
  days: { from: Choice<string>; to: Choice<string>; weekStart: WeekStart };
  timezone: string;
}

/** Unit and the first and last production days (picked from a calendar, opening on the plant today), left in the card head. */
function PreviewFilters({ unit, unitOptions, days, timezone }: PreviewFiltersProps) {
  const ids = ['', ...unitOptions.map((o) => o.value)];
  const nameOf = (id: string) => unitOptions.find((o) => o.value === id)?.label ?? 'Choose a unit';
  const today = plantToday(timezone);
  return (
    <>
      <BandSelect id="previewUnit" label="Unit" value={unit.value} options={ids} labelOf={nameOf} onChange={unit.set} />
      <DatePickerField label="First production day" value={days.from.value} onChange={days.from.set} fallbackDate={today} weekStart={days.weekStart} testId="previewFrom" />
      <DatePickerField label="Last production day" value={days.to.value} onChange={days.to.set} fallbackDate={days.from.value || today} weekStart={days.weekStart} testId="previewTo" />
    </>
  );
}

/**
 * The Preview card (owner 14 Dec 2026): unit and production days left in its head, "?" and "Preview" at the right end;
 * "Preview" runs the server preview of the stored version or of the unsaved edits for up to 62 production days (a click,
 * never on render); the result line, the warnings as the card's one "!", and the shifts. Nothing is stored.
 */
export function CalendarPreviewPanel({ candidate, unitOptions, defaultUnitId, timezone, weekStart }: CalendarPreviewPanelProps) {
  const [unitId, setUnitId] = useState(defaultUnitId);
  const [localFrom, setLocalFrom] = useState('');
  const [localTo, setLocalTo] = useState('');
  const preview = useCalendarPreview();
  const pref = useCalendarPreference();
  const reasonId = useId();
  const blocked = previewBlockedReason({ unitId, localFrom, localTo });
  const run = () => {
    const chosen = candidate();
    if (chosen && !blocked) preview.submit({ unitId, localFrom, localTo, ...chosen }).catch(() => undefined);
  };
  const action = (
    <span className="inline-flex" data-testid="calendar-preview-submit">
      <Button size="sm" variant="secondary" onClick={run} disabled={Boolean(blocked) || preview.isPending} aria-describedby={blocked ? reasonId : undefined} data-testid="calendar-preview-run">
        Preview
      </Button>
      <DisabledReason id={reasonId} reason={blocked} />
    </span>
  );
  const days = { from: { value: localFrom, set: setLocalFrom }, to: { value: localTo, set: setLocalTo }, weekStart };
  const filters = <PreviewFilters unit={{ value: unitId, set: setUnitId }} unitOptions={unitOptions} days={days} timezone={timezone} />;
  return (
    <TableCard title="Preview" filters={filters} help={previewHelp()} warn={warningLines(preview.data, pref)} actions={action}>
      <div className="space-y-3" data-testid="calendar-preview">
        <RefusalNotice error={preview.error} timezone={timezone} />
        {preview.data ? (
          <div className="space-y-2">
            <ResultLine view={preview.data} />
            <CalendarPreviewTable preview={preview.data} />
          </div>
        ) : (
          <p className="text-sm text-muted-foreground" data-testid="preview-empty">
            No preview yet.
          </p>
        )}
      </div>
    </TableCard>
  );
}
