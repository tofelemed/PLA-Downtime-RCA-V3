import type { ReactNode } from 'react';
import { ObjectSearchSelect, PageBand, type BandSecondLine } from '@/features/ux-kit/band';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { usePeriodSelectionOptions } from '../hooks/use-period-selection-options';
import { choiceSummary, classLabel, filtersSummary, trendLabel } from '../model/band-summary';
import type { DowntimeFilters } from '../model/downtime-filters';
import type { DowntimeFilterScope } from '../model/page-settings';
import { MicroStopsToggle, RevisionSelect, ScheduleSelect, TrendSelect } from './band-selects';
import { PeriodSelectionFilters } from './period-selection-filters';
import { ProductionDateRange } from './production-date-range';
import { WindowPresetSelect } from './window-preset-select';

export interface DowntimeFiltersBarProps {
  scope?: DowntimeFilterScope;
  showTrend?: boolean;
  showSchedule?: boolean;
  /** the page's focused analysis select (Show / Rank by / Compare), first on the filters line; it keeps its label until its phase */
  mode?: ReactNode;
  /** the mode's chosen option in words, for the phone summary */
  modeText?: string;
  filters: DowntimeFilters;
  onChange: (patch: Partial<DowntimeFilters>) => void;
  /** the page's export at the band's far end (snapshot pages, money roles) */
  end?: ReactNode;
}

type Patch = DowntimeFiltersBarProps['onChange'];

/** The window: the preset and the plant-date From / To, kept together as one unit (UI review X1). */
function WindowGroup({ filters, onChange, timeZone }: { filters: DowntimeFilters; onChange: Patch; timeZone: string }) {
  return (
    <div className="flex flex-wrap items-center gap-3 sm:flex-nowrap" data-testid="downtime-window-group">
      <WindowPresetSelect filters={filters} onChange={onChange} />
      <ProductionDateRange from={filters.from} to={filters.to} timeZone={timeZone} onChange={(range) => onChange({ ...range, windowLabel: 'Chosen dates', relativeWindow: null })} />
    </div>
  );
}

/** Which filters the page's figures take (the scope rules of `page-settings.ts`, unchanged). */
function shownFilters({ scope = 'period', showTrend = true, showSchedule = true }: DowntimeFiltersBarProps) {
  return {
    period: scope === 'period',
    schedule: showSchedule && (scope === 'period' || scope === 'operational'),
    trend: showTrend,
    micro: scope === 'period',
  };
}

/** The product, shift and crew fields in their own words ("All products · 2 shifts · All crews"), for the phone summary. */
function usePeriodWords(filters: DowntimeFilters): string[] {
  const options = usePeriodSelectionOptions();
  return [
    choiceSummary(filters.productIds, options.products, { all: 'All products', many: (count) => `${count} products` }),
    choiceSummary(filters.shiftNames, options.shifts, { all: 'All shifts', many: (count) => `${count} shifts` }),
    choiceSummary(filters.crewIds, options.crews, { all: 'All crews', many: (count) => `${count} crews` }),
  ];
}

type Shown = ReturnType<typeof shownFilters>;

/** Line 2 in its controls' words, the parts shown only ("Time trend · All products · … · By day"), for the phone button. */
function lineSummary({ filters, modeText }: DowntimeFiltersBarProps, shown: Shown, periodWords: readonly string[]): string {
  const schedule = shown.schedule ? classLabel(filters.scheduleClass) : null;
  const trend = shown.trend ? trendLabel(filters.trendBy) : null;
  const micro = shown.micro && filters.includeMicroStops ? 'Include micro-stops' : null;
  return filtersSummary([modeText, ...periodWords, schedule, trend, micro]);
}

/** Line 2's controls: the page's mode first, then the filters its figures take. */
function LineControls({ filters, onChange, mode, shown }: Pick<DowntimeFiltersBarProps, 'filters' | 'onChange' | 'mode'> & { shown: Shown }) {
  return (
    <>
      {mode}
      {shown.period && <PeriodSelectionFilters filters={filters} onChange={onChange} />}
      {shown.schedule && <ScheduleSelect value={filters.scheduleClass} onChange={onChange} />}
      {shown.trend && <TrendSelect value={filters.trendBy} onChange={onChange} />}
      {shown.micro && <MicroStopsToggle checked={filters.includeMicroStops} onChange={onChange} />}
    </>
  );
}

/** Line 2, "Filters" (the controller's band ruling, X18): the selects that change the view, folded into a sheet on phones. */
function filtersLine(props: DowntimeFiltersBarProps, periodWords: readonly string[]): BandSecondLine {
  const shown = shownFilters(props);
  const any = Boolean(props.mode) || shown.period || shown.schedule || shown.trend;
  const content = any ? <LineControls filters={props.filters} onChange={props.onChange} mode={props.mode} shown={shown} /> : null;
  return { label: 'Filters', summary: lineSummary(props, shown, periodWords), content };
}

/** The band itself: line 1 the scope with the export at its far end, line 2 the filters. */
function ScopeBand({ periodWords, ...props }: DowntimeFiltersBarProps & { periodWords: readonly string[] }) {
  const { filters, onChange, scope = 'period', end } = props;
  const env = useEventHubEnv();
  return (
    <PageBand label="Downtime scope" testId="downtime-filters" end={end} second={filtersLine(props, periodWords)}>
      <ObjectSearchSelect
        label="Units"
        allLabel="All units"
        manyLabel={(count) => `${count} units`}
        testId="filter-units"
        options={env.units.map((unit) => ({ value: unit.id, label: unit.name }))}
        selected={filters.unitIds}
        onChange={(unitIds) => onChange({ unitIds: [...unitIds].sort() })}
      />
      <WindowGroup filters={filters} onChange={onChange} timeZone={env.timezone} />
      {scope !== 'operational' && <RevisionSelect approvedOnly={filters.approvedOnly} onChange={onChange} />}
    </PageBand>
  );
}

/** A period page's band: its product, shift and crew choices are read only where those fields are offered. */
function PeriodScopeBand(props: DowntimeFiltersBarProps) {
  return <ScopeBand {...props} periodWords={usePeriodWords(props.filters)} />;
}

/**
 * The downtime band (page 13 rulings 3–7, the PLA band pattern X18): line 1 holds the scope — the units as the band's
 * search field, the window and its plant dates, the revision — with the export at its far end; line 2 holds the
 * page's mode, products / shifts / crews, schedule class, trend step and micro-stops, folded into one "Filters" button
 * below 640 px. Dropdowns are named by their options. Filters that do not apply to the page's figures are not offered.
 */
export function DowntimeFiltersBar(props: DowntimeFiltersBarProps) {
  return shownFilters(props).period ? <PeriodScopeBand {...props} /> : <ScopeBand {...props} periodWords={[]} />;
}
