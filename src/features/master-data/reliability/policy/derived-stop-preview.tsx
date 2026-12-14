import { useState, type ReactNode } from 'react';
import { useDerivedStopPreview } from '@/api/v2/queries/reliability-policies';
import type { DerivedStopPreview as PreviewView } from '@/api/v2/types/stop-policy';
import { Button } from '@/features/ux-kit/controls/button';
import { DataTable, StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { DatePickerField, rangeFromDates } from '@/features/ux-kit/date-inputs';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { plural } from '@/features/ux-kit/format/plural';
import { labelOf, SCHEDULE_CLASS_LABELS } from '@/features/ux-kit/labels';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { addCalendarDays, utcToPlantLocal } from '@/lib/dates';
import { useReliabilityFormat } from '../shared/use-reliability-format';

interface PreviewRow {
  key: string;
  startTime: string;
  endTime: string | null;
  derivedAs: string;
}

/** "Stop · Unplanned" from the class the engine applied, "Slowdown · 35 % of the rate lost" from its share (Ask 51.6). */
function useRows(data: PreviewView | undefined): PreviewRow[] {
  const { percent } = useNumberFormat();
  if (!data) return [];
  const stops = data.stops.map((stop) => ({ key: stop.key, startTime: stop.startTime, endTime: stop.endTime, derivedAs: `Stop · ${labelOf(SCHEDULE_CLASS_LABELS, stop.scheduleClass)}` }));
  const slowdowns = data.slowdowns.map((slow) => ({
    key: slow.key,
    startTime: slow.startTime,
    endTime: slow.endTime,
    derivedAs: slow.fraction === null ? 'Slowdown' : `Slowdown · ${percent(Number(slow.fraction) * 100, 0)} of the rate lost`,
  }));
  return [...stops, ...slowdowns];
}

function columnsOf(at: (iso: string) => string, wide: boolean): Array<DataTableColumn<PreviewRow>> {
  const end = (row: PreviewRow): ReactNode => (row.endTime ? at(row.endTime) : 'Open at window end');
  if (!wide) {
    return [{ id: 'row', header: 'Derived', cell: (row) => <StackedCell lines={[{ parts: [row.derivedAs], tone: 'strong' }, { parts: [at(row.startTime), end(row)], keepWhole: true, tone: 'muted' }]} /> }];
  }
  return [
    { id: 'start', header: 'Start', nowrap: true, cell: (row) => at(row.startTime) },
    { id: 'end', header: 'End', nowrap: true, cell: end },
    { id: 'as', header: 'Derived as', cell: (row) => row.derivedAs },
  ];
}

interface PreviewDays {
  start: string;
  end: string;
}

/** Yesterday and today on the plant calendar: the default window (the last day's samples and more). */
function defaultDays(timeZone: string): PreviewDays {
  const today = utcToPlantLocal(new Date().toISOString(), timeZone).slice(0, 10);
  return { start: addCalendarDays(today, -1), end: today };
}

/** The picked days as the request's half-open window, cut at now; null while the days are not in order. */
function windowOf(days: PreviewDays, timeZone: string): { from: string; to: string } | null {
  if (!days.start || !days.end || days.end < days.start) return null;
  const range = rangeFromDates(days, timeZone);
  if (!range.from || !range.to) return null;
  const now = new Date().toISOString();
  return { from: range.from, to: range.to < now ? range.to : now };
}

const DAYS_REASON_ID = 'preview-days-reason';

/**
 * Derived stops and slowdowns of the unit over picked plant days of stored state samples (the dialog's body; ruling
 * 20). Days come from a calendar only (owner 13 Dec 2026); nothing is written.
 */
export function DerivedStopPreview({ unitId, timezone }: { unitId: string; timezone: string }) {
  const [days, setDays] = useState<PreviewDays>(() => defaultDays(timezone));
  const preview = useDerivedStopPreview();
  const format = useReliabilityFormat();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const rows = useRows(preview.data);
  const window = windowOf(days, timezone);
  const blocked = window ? null : 'Choose the days in order.';
  const run = () => {
    if (window) void preview.submit({ unitId, ...window }).catch(() => null);
  };
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2" data-testid="preview-window">
        <DatePickerField label="From" value={days.start} onChange={(start) => setDays((d) => ({ ...d, start }))} testId="preview-from" />
        <DatePickerField label="To" value={days.end} onChange={(end) => setDays((d) => ({ ...d, end }))} testId="preview-to" />
        <DisabledReason id={DAYS_REASON_ID} reason={blocked} />
        <Button size="sm" disabled={!unitId || Boolean(blocked) || preview.isPending} aria-describedby={blocked ? DAYS_REASON_ID : undefined} onClick={run}>
          Preview derived stops and slowdowns
        </Button>
      </div>
      {preview.error && <FriendlyErrorAlert error={preview.error} />}
      {preview.data && (
        <div className="space-y-2 text-sm" aria-live="polite">
          <p>{preview.data.mapped ? `${plural(preview.data.stops.length, 'stop', 'stops')}, ${plural(preview.data.slowdowns.length, 'slowdown', 'slowdowns')}` : 'No state mapping at the start of this window.'}</p>
          {rows.length > 0 && <DataTable caption="Derived stops and slowdowns" columns={columnsOf(format.shortDateTime, wide)} rows={rows} getRowKey={(row) => row.key} pager="none" density="compact" />}
        </div>
      )}
    </div>
  );
}
