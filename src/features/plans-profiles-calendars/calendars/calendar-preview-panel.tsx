import { useId, useState } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import { useCalendarPreview } from '@/api/v2/queries/calendars';
import type { CalendarPreviewView } from '@/api/v2/types/calendars';
import { DateInput } from '@/features/ux-kit/date-inputs';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { DurationText } from '@/features/ux-kit/duration-text';
import { Section } from '@/features/ux-kit/page-layout';
import { WarningNote } from '@/features/ux-kit/report-look/warning-note';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { formatShortDate } from '@/lib/dates/short-date';
import { useCalendarPreference } from '@/lib/dates';
import { FormField } from '../components/form-field';
import { NativeSelect, type Option } from '../components/native-select';
import { RefusalNotice } from '../components/refusal-notice';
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

/** One warning note listing the server's warnings, clock changes first (ruling 20). */
function PreviewWarnings({ view }: { view: CalendarPreviewView }) {
  const pref = useCalendarPreference();
  if (view.warnings.length === 0) return null;
  const ordered = [...view.warnings.filter(isDstWarning), ...view.warnings.filter((w) => !isDstWarning(w))];
  return (
    <WarningNote lead="Check before publishing:" as="div" testId={ordered.some(isDstWarning) ? 'dst-warnings' : 'preview-warnings'}>
      <ul className="space-y-1">
        {ordered.map((warning) => (
          <li key={`${warning.code}-${warning.localDate}-${warning.shiftName}`} data-testid={isDstWarning(warning) ? 'dst-warning' : 'preview-warning'} data-code={warning.code}>
            {formatShortDate(warning.localDate, pref)}
            {warning.shiftName ? ` ${warning.shiftName}` : ''}: {warningText(warning)}
          </li>
        ))}
      </ul>
    </WarningNote>
  );
}

/**
 * The Preview card (page 52 ruling 20): Unit · First production day · Last production day · "Preview", which runs the
 * server preview of the stored version or of the unsaved edits for up to 62 production days (a click, never on render);
 * the result line, one warning note and the shifts. Nothing is stored.
 */
export function CalendarPreviewPanel({ candidate, unitOptions, defaultUnitId, timezone }: CalendarPreviewPanelProps) {
  const [unitId, setUnitId] = useState(defaultUnitId);
  const [localFrom, setLocalFrom] = useState('');
  const [localTo, setLocalTo] = useState('');
  const preview = useCalendarPreview();
  const reasonId = useId();
  const blocked = previewBlockedReason({ unitId, localFrom, localTo });
  const run = () => {
    const chosen = candidate();
    if (chosen && !blocked) preview.submit({ unitId, localFrom, localTo, ...chosen }).catch(() => undefined);
  };
  return (
    <Section framed title="Preview" help={previewHelp()}>
      <div className="space-y-3" data-testid="calendar-preview">
        <div className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
          <FormField id="previewUnit" label="Unit">
            <NativeSelect size="form" id="previewUnit" value={unitId} options={unitOptions} placeholder="Choose a unit" onChange={setUnitId} />
          </FormField>
          <DateInput id="previewFrom" label="First production day" value={localFrom} onChange={setLocalFrom} />
          <DateInput id="previewTo" label="Last production day" value={localTo} onChange={setLocalTo} />
          {/* the old second step's test id stays on a wrapper of the one button (existing end-to-end specs) */}
          <span className="inline-flex" data-testid="calendar-preview-submit">
            <Button variant="outline" onClick={run} disabled={Boolean(blocked) || preview.isPending} aria-describedby={blocked ? reasonId : undefined} data-testid="calendar-preview-run">
              Preview
            </Button>
          </span>
        </div>
        {/* the button, then its reason, aligned with it at the row's end (UI review 52.6, the 35.2 order) */}
        <div className="flex justify-start sm:justify-end" data-testid="calendar-preview-reason">
          <DisabledReason id={reasonId} reason={blocked} />
        </div>
        <RefusalNotice error={preview.error} timezone={timezone} />
        {preview.data ? (
          <div className="space-y-2">
            <ResultLine view={preview.data} />
            <PreviewWarnings view={preview.data} />
            <CalendarPreviewTable preview={preview.data} />
          </div>
        ) : (
          <p className="text-sm text-muted-foreground" data-testid="preview-empty">
            No preview yet.
          </p>
        )}
      </div>
    </Section>
  );
}
