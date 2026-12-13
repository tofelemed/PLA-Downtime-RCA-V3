import { ObjectSearchSelect } from '@/features/ux-kit/band';
import { Button } from '@/features/ux-kit/controls/button';
import { DebouncedSearchInput } from '@/features/ux-kit/debounced-search-input';
import type { EventFilterState } from '../model/event-filters';
import { useEventHubEnv } from '../use-event-hub-env';
import { EventFilterLine } from './event-filters-bar';
import { EventRangeControl } from './event-range-control';

export interface EventHubBandProps {
  filters: EventFilterState;
  onChange: (next: EventFilterState) => void;
  onReset: () => void;
  /** the page's own window is in force (a shift or a link's dates override the header's here) */
  pageWindow: boolean;
  onClearPageWindow: () => void;
}

/**
 * The Event Hub's filter row (owner 13 Dec 2026, P01 standard): search, units, then the filters by importance and a
 * unit's shift, compact controls whose widths fit their words, wrapping to a second row at most. The window — a preset
 * or a custom range — lives in the header (round 3); Export CSV is gone and the RCA trigger settings moved to
 * Configuration › RCA library.
 */
export function EventHubBand({ filters, onChange, onReset, pageWindow, onClearPageWindow }: EventHubBandProps) {
  const env = useEventHubEnv();
  return (
    <section role="group" aria-label="Event filters" data-testid="event-filters" className="flex flex-wrap items-center gap-2">
      <DebouncedSearchInput label="Search description or source id" placeholder="Search events" value={filters.q} onChange={(q) => onChange({ ...filters, q })} className="w-44" />
      <ObjectSearchSelect
        label="Units"
        allLabel="All units"
        manyLabel={(count) => `${count} units`}
        widthClass="w-44"
        testId="filter-units"
        options={env.units.map((unit) => ({ value: unit.id, label: unit.name }))}
        selected={filters.unitIds}
        onChange={(unitIds) => onChange({ ...filters, unitIds: [...unitIds] })}
      />
      <EventFilterLine filters={filters} onChange={onChange} />
      <EventRangeControl filters={filters} custom={pageWindow} onChange={onChange} onClear={onClearPageWindow} />
      <Button variant="ghost" size="sm" onClick={onReset} data-testid="filter-reset">
        Reset filters
      </Button>
    </section>
  );
}
