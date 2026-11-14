import { useMemo } from 'react';
import { toDigits } from '@/lib/dates';
import { DataTable, StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { useShortForms } from '@/features/ux-kit/format/use-short-forms';
import { labelOf, SAMPLE_QUALITY_LABELS } from '@/features/ux-kit/labels';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { plural } from '@/features/ux-kit/format/plural';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { NativeSelect } from '../components/native-select';
import { sampleDisplayValue, type SignalSample } from './historian-model';

export interface SampleSeries {
  id: string;
  name: string;
  samples: readonly SignalSample[];
  /** canonical unit of measure */
  uom?: string | null;
}

export interface SamplesTableProps {
  series: readonly SampleSeries[];
  timezone: string;
  /** the series shown (the card head's "Samples of" select) */
  shownId: string;
}

/** "13 Nov 10:05:12": the short plant form with seconds, since samples can be seconds apart (page 59 ruling 8). */
function useSampleTime(timezone: string) {
  const { shortDateTime } = useShortForms(timezone);
  const { digits } = useNumberFormat();
  return (iso: string) => `${shortDateTime(iso)}:${toDigits(String(new Date(iso).getUTCSeconds()).padStart(2, '0'), digits)}`;
}

function columnsOf(wide: boolean, time: (iso: string) => string, value: (sample: SignalSample) => string, uom: string | null): DataTableColumn<SignalSample>[] {
  const valueHeading = uom ? `Value (${uom})` : 'Value';
  if (!wide) {
    const cell = (sample: SignalSample) => (
      <StackedCell
        lines={[
          { parts: [time(sample.observedAt), `${value(sample)}${uom ? ` ${uom}` : ''}`], tone: 'strong', keepWhole: true },
          { parts: [labelOf(SAMPLE_QUALITY_LABELS, sample.quality), plural(sample.revisions, 'revision', 'revisions')], tone: 'muted' },
        ]}
      />
    );
    return [{ id: 'sample', header: 'Time', cell }];
  }
  return [
    { id: 'time', header: 'Time', nowrap: true, cell: (sample) => time(sample.observedAt) },
    { id: 'value', header: valueHeading, align: 'right', nowrap: true, cell: value },
    { id: 'quality', header: 'Quality', nowrap: true, cell: (sample) => labelOf(SAMPLE_QUALITY_LABELS, sample.quality) },
    { id: 'revisions', header: 'Revisions', align: 'right', nowrap: true, cell: (sample) => sample.revisions },
  ];
}

/** The card head's "Samples of" select, unlabelled and named by the chosen signal (page 59 ruling 7). */
export function SamplesOfSelect({ series, shownId, onChange }: { series: readonly SampleSeries[]; shownId: string; onChange: (id: string) => void }) {
  if (series.length < 2) return null;
  return (
    <div className="w-full sm:w-64">
      <NativeSelect id="samples-of" ariaLabel="Samples of" value={shownId} options={series.map((entry) => ({ value: entry.id, label: entry.name }))} onChange={onChange} />
    </div>
  );
}

/**
 * Stored samples of one of the trended signals in the period, 20 per page (newest revision of each; page 59 rulings 8,
 * 10): times in the short plant form with seconds, the value heading with its unit; one stacked column below 640 px.
 */
export function SamplesTable({ series, timezone, shownId }: SamplesTableProps) {
  const shown = series.find((entry) => entry.id === shownId) ?? series[0];
  const rows = useMemo(() => (shown ? shown.samples.filter((sample) => sample.inWindow) : []), [shown]);
  const { digits } = useNumberFormat();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const time = useSampleTime(timezone);
  if (!shown) return null;
  return (
    <div data-testid="trend-samples">
      <DataTable
        caption={`Samples of ${shown.name}`}
        columns={columnsOf(wide, time, (sample) => sampleDisplayValue(sample, digits), shown.uom ?? null)}
        rows={rows}
        getRowKey={(sample) => `${sample.observedAt}|${sample.sourceRevision}`}
        empty={{ title: 'No samples', text: 'Nothing was stored for this signal in the period.' }}
      />
    </div>
  );
}
