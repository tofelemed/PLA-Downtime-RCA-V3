import { ObjectSearchSelect, PageBand } from '@/features/ux-kit/band';
import { eventBandSummary } from '../model/event-band-summary';
import { customRangeStart, type EventFilterState } from '../model/event-filters';
import { useEventHubEnv } from '../use-event-hub-env';
import { EventFilterLine } from './event-filters-bar';
import { ExportEventsButton } from './export-events-button';
import { RcaTriggerSettingsLink } from './rca-trigger-settings-link';
import { WindowSelect, type ChosenWindow } from './window-select';

export interface EventHubBandProps {
  filters: EventFilterState;
  onChange: (next: EventFilterState) => void;
  onReset: () => void;
}

/**
 * The Event Hub's band (page 29 rulings 2–4): line 1 the scope — the units as the band's search field, the window and
 * "Custom range…" — with Export CSV and "RCA trigger settings ↗" at its far end; line 2 "Filters". Below 640 px the whole
 * band, its far end included, is one summary button ("All units · Last 30 days · …") opening one sheet.
 */
export function EventHubBand({ filters, onChange, onReset }: EventHubBandProps) {
  const env = useEventHubEnv();
  const summary = eventBandSummary(filters, { unitName: env.unitName, reasonName: env.reasonName });
  const chooseWindow = (w: ChosenWindow) => onChange({ ...filters, from: w.from, to: w.to, windowLabel: w.label, relativeWindow: w.relative ?? null });
  return (
    <PageBand
      label="Event Hub scope"
      testId="event-filters"
      summary={summary}
      end={
        <>
          <ExportEventsButton filters={filters} />
          <RcaTriggerSettingsLink />
        </>
      }
      second={{ label: 'Filters', summary, content: <EventFilterLine filters={filters} onChange={onChange} onReset={onReset} /> }}
    >
      <ObjectSearchSelect
        label="Units"
        allLabel="All units"
        manyLabel={(count) => `${count} units`}
        widthClass="sm:w-48"
        testId="filter-units"
        options={env.units.map((unit) => ({ value: unit.id, label: unit.name }))}
        selected={filters.unitIds}
        onChange={(unitIds) => onChange({ ...filters, unitIds: [...unitIds] })}
      />
      <WindowSelect unitIds={filters.unitIds} label={filters.windowLabel} bounds={customRangeStart(filters)} onChange={chooseWindow} />
    </PageBand>
  );
}
