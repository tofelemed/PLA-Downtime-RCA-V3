import { DateTimeInput } from '@/features/ux-kit/date-inputs';
import { FormPart } from '@/features/ux-kit/form-part';
import { RCA_SERIES_MODE_LABELS } from '@/features/ux-kit/labels/rca-labels';
import { SERIES_MODES, type SeriesForm } from '../../model/evidence-form';
import { useRcaFormat } from '../../use-rca-format';
import { ChoiceField, TextField } from '../components/form-controls';

/**
 * Part "Time series (PI historian)" of a "Time Series" item: PI streams, mode and window (stored with the evidence).
 * The note is the part's hint (ruling 9).
 */
export function SeriesFields({ value, onChange }: { value: SeriesForm; onChange: (next: SeriesForm) => void }) {
  const { timezone } = useRcaFormat();
  const set = (patch: Partial<SeriesForm>) => onChange({ ...value, ...patch });
  const modes = SERIES_MODES.map((mode) => ({ value: mode, label: RCA_SERIES_MODE_LABELS[mode] }));
  return (
    <FormPart title="Time series (PI historian)" hint="Record which streams and window support this evidence.">
      <div className="min-w-0 sm:col-span-2">
        <TextField id="ts-streams" label="Streams or tags" value={value.streams} maxLength={2000} placeholder="e.g. P101.VIB, P101.TEMP" onChange={(streams) => set({ streams })} />
      </div>
      <ChoiceField id="ts-mode" label="Mode" value={value.mode} options={modes} onChange={(mode) => set({ mode })} />
      <TextField id="ts-interval" label="Interval" value={value.interval} maxLength={20} placeholder="e.g. 1m" onChange={(interval) => set({ interval })} />
      <DateTimeInput compact label="From" value={value.start} timeZone={timezone} onChange={(start) => set({ start })} />
      <DateTimeInput compact label="To" value={value.end} timeZone={timezone} onChange={(end) => set({ end })} />
      <TextField id="ts-intervals" label="Number of intervals" value={value.intervals} onChange={(intervals) => set({ intervals })} />
      <TextField id="ts-summary" label="Summary types" value={value.summaryTypes} maxLength={100} placeholder="e.g. min, max, average" onChange={(summaryTypes) => set({ summaryTypes })} />
    </FormPart>
  );
}
