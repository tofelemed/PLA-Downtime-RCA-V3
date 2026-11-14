import type { SignalPreviewView } from '@/api/v2/types/integration-mappings';
import { DataTable, StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { useShortForms } from '@/features/ux-kit/format/use-short-forms';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { samplesCaption, SHOWN_SAMPLES } from './samples-caption';

type Sample = SignalPreviewView['samples'][number];

const valueOf = (sample: Sample) => String(sample.stateName ?? sample.value ?? 'No value');
const periodOf = (sample: Sample) => (sample.inWindow ? 'In period' : 'Boundary neighbour');

function columnsOf(wide: boolean, shortDateTime: (iso: string) => string): DataTableColumn<Sample>[] {
  if (!wide) {
    const cell = (sample: Sample) => (
      <StackedCell
        lines={[
          { parts: [shortDateTime(sample.observedAt), valueOf(sample)], tone: 'strong', keepWhole: true },
          { parts: [`Quality ${sample.quality}`, `Revision ${sample.sourceRevision}`, periodOf(sample)], tone: 'muted' },
        ]}
      />
    );
    return [{ id: 'sample', header: 'Observed at', cell }];
  }
  return [
    { id: 'at', header: 'Observed at', nowrap: true, cell: (sample) => shortDateTime(sample.observedAt) },
    { id: 'value', header: 'Value / state', cell: valueOf },
    { id: 'quality', header: 'Quality', nowrap: true, cell: (sample) => sample.quality },
    { id: 'revision', header: 'Revision', align: 'right', nowrap: true, cell: (sample) => sample.sourceRevision },
    { id: 'period', header: 'In period', nowrap: true, cell: periodOf },
  ];
}

/** The stored samples behind a preview: the first 50, the truncation said, one stacked column below 640 px (ruling 24). */
export function StoredSamples({ view, timezone }: { view: SignalPreviewView; timezone: string }) {
  const wide = useMediaQuery('(min-width: 640px)', true);
  const { shortDateTime } = useShortForms(timezone);
  const { number } = useNumberFormat();
  return (
    <div className="space-y-2">
      <p className="text-sm text-muted-foreground" data-testid="samples-caption">{samplesCaption(view.samples.length, number)}</p>
      <DataTable caption="Stored samples" columns={columnsOf(wide, shortDateTime)} rows={view.samples.slice(0, SHOWN_SAMPLES)} getRowKey={(sample) => sample.observedAt} pager="none" density="compact" />
    </div>
  );
}
