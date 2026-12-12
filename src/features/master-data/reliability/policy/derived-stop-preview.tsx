import { useState, type ReactNode } from 'react';
import { useDerivedStopPreview } from '@/api/v2/queries/reliability-policies';
import { rollingWindow, DAY_MS } from '@/api/v2/queries/time-window';
import type { DerivedStopPreview as PreviewView } from '@/api/v2/types/stop-policy';
import { Button } from '@/features/ux-kit/controls/button';
import { DataTable, StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { DateRangeInput, type InstantRange } from '@/features/ux-kit/date-inputs';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { plural } from '@/features/ux-kit/format/plural';
import { labelOf, SCHEDULE_CLASS_LABELS } from '@/features/ux-kit/labels';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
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

/** Derived stops and slowdowns of the unit over a window of stored state samples (the side panel's body; ruling 20). */
export function DerivedStopPreview({ unitId, timezone }: { unitId: string; timezone: string }) {
  const [range, setRange] = useState<InstantRange>(() => rollingWindow(DAY_MS));
  const preview = useDerivedStopPreview();
  const format = useReliabilityFormat();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const rows = useRows(preview.data);
  const run = () => {
    if (range.from && range.to) void preview.submit({ unitId, from: range.from, to: range.to }).catch(() => null);
  };
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-3" data-testid="preview-window">
        <DateRangeInput label="State preview period" toLabel="To" value={range} timeZone={timezone} onChange={setRange} textEntry calendarPicker toolbar />
        <Button variant="outline" disabled={!unitId || !range.from || !range.to || preview.isPending} onClick={run}>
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
