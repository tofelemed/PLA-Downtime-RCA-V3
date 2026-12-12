import { useId } from 'react';
import type { SignalView } from '@/api/v2/types/integration-mappings';
import { Button } from '@/features/ux-kit/controls/button';
import { ObjectSearchSelect, PageBand } from '@/features/ux-kit/band';
import { DateRangeInput, type InstantRange } from '@/features/ux-kit/date-inputs';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { useShortForms } from '@/features/ux-kit/format/use-short-forms';
import { ActionIcon } from '@/lib/icons';
import { cn } from '@/lib/utils';
import { MAX_TREND_SIGNALS } from './historian-model';

export interface HistorianBandProps {
  catalog: readonly SignalView[];
  signalIds: readonly string[];
  range: InstantRange;
  timezone: string;
  /** the period is longer than one preview allows: both date fields take the danger border */
  invalid: boolean;
  onSignals: (ids: readonly string[]) => void;
  onRange: (range: InstantRange) => void;
  /** null while no series has loaded (the button is disabled with its reason) */
  onExport: (() => void) | null;
}

const MAX_REASON = `At most ${MAX_TREND_SIGNALS} signals per trend.`;

function ExportButton({ onExport }: { onExport: (() => void) | null }) {
  const reasonId = useId();
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <Button variant="outline" onClick={onExport ?? undefined} disabled={!onExport} aria-describedby={onExport ? undefined : reasonId} data-testid="trend-export">
        <ActionIcon.export className="mr-1 h-4 w-4" aria-hidden="true" /> Export CSV
      </Button>
      <DisabledReason id={reasonId} reason={onExport ? null : 'Choose a signal first.'} />
    </div>
  );
}

/**
 * The trend band (page 59 rulings 2–4): the signals search field (multi, at most five, current signals only), then the
 * unlabelled From and To fields with their dates and times, the period the request uses and the summary states (UI review
 * 59.1), "Export CSV" at the far end. Below 640 px it folds into its summary. The default and the URL keys are unchanged.
 */
export function HistorianBand({ catalog, signalIds, range, timezone, invalid, onSignals, onRange, onExport }: HistorianBandProps) {
  const { shortDateTime } = useShortForms(timezone);
  const options = catalog.filter((signal) => signal.effectiveTo === null || signalIds.includes(signal.id)).map((signal) => ({ value: signal.id, label: signal.name }));
  const chosen = signalIds.length === 0 ? 'No signal chosen' : signalIds.length === 1 ? (options.find((option) => option.value === signalIds[0])?.label ?? '1 signal') : `${signalIds.length} signals`;
  const summary = `${chosen} · ${shortDateTime(range.from)} – ${shortDateTime(range.to)}`;
  return (
    <PageBand label="Trend scope" summary={summary} end={<ExportButton onExport={onExport} />} testId="historian-filters">
      <ObjectSearchSelect
        label="Signals"
        allLabel="Choose signals"
        manyLabel={(count) => `${count} signals`}
        options={options}
        selected={[...signalIds]}
        onChange={onSignals}
        max={{ count: MAX_TREND_SIGNALS, reason: MAX_REASON }}
        widthClass="sm:w-64"
        testId="trend-signal"
      />
      <div className={cn(invalid && '[&_input]:border-danger')}>
        <DateRangeInput label="Period" mode="datetime" value={range} timeZone={timezone} onChange={onRange} toolbar hideFieldLabels />
      </div>
    </PageBand>
  );
}
