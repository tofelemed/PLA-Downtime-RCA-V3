import type { ReactNode } from 'react';
import { ObjectSearchSelect, PageBand } from '@/features/ux-kit/band';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { usePeriodSelectionOptions } from '../hooks/use-period-selection-options';
import { useDowntimeBandSummary } from '../hooks/use-downtime-band-summary';
import { choiceSummary } from '../model/band-summary';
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

/** The chosen products, shifts and crews in their fields' words ("Film grade", "2 shifts"); choices left at "all" give none. */
function usePeriodWords(filters: DowntimeFilters): string[] {
  const options = usePeriodSelectionOptions();
  const narrowed = [
    filters.productIds.length > 0 && choiceSummary(filters.productIds, options.products, { all: 'All products', many: (count) => `${count} products` }),
    filters.shiftNames.length > 0 && choiceSummary(filters.shiftNames, options.shifts, { all: 'All shifts', many: (count) => `${count} shifts` }),
    filters.crewIds.length > 0 && choiceSummary(filters.crewIds, options.crews, { all: 'All crews', many: (count) => `${count} crews` }),
  ];
  return narrowed.filter((word): word is string => Boolean(word));
}

type Shown = ReturnType<typeof shownFilters>;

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

/** How many controls line 2 would hold (products, shifts and crews are three fields). */
function lineTwoCount(shown: Shown, mode: boolean): number {
  return Number(mode) + (shown.period ? 3 : 0) + Number(shown.schedule) + Number(shown.trend) + Number(shown.micro);
}

/**
 * The band itself: line 1 the scope with the export at its far end, line 2 "Filters"; a line 2 of one control is not
 * drawn and the control ends line 1 (page 14 F2, as page 10's band). Below 640 px one summary button.
 */
function ScopeBand({ periodWords, ...props }: DowntimeFiltersBarProps & { periodWords: readonly string[] }) {
  const { filters, onChange, scope = 'period', end } = props;
  const env = useEventHubEnv();
  const shown = shownFilters(props);
  const revision = scope !== 'operational';
  const summary = useDowntimeBandSummary(filters, { revision, schedule: shown.schedule, micro: shown.micro }, periodWords);
  const count = lineTwoCount(shown, Boolean(props.mode));
  const controls = count > 0 ? <LineControls filters={filters} onChange={onChange} mode={props.mode} shown={shown} /> : null;
  const single = count === 1;
  return (
    <PageBand label="Downtime scope" testId="downtime-filters" end={end} summary={summary} second={{ label: 'Filters', summary, content: single ? null : controls }}>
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
      {revision && <RevisionSelect approvedOnly={filters.approvedOnly} onChange={onChange} />}
      {single && controls}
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
 * page's mode, products / shifts / crews, schedule class, trend step and micro-stops, each at a fixed width (F2), or
 * joins line 1 when it would hold one control (page 14 F2). Below
 * 640 px the whole band is one summary button whose sheet holds both lines and the export (F1, as the PLA pages).
 * Dropdowns are named by their options. Filters that do not apply to the page's figures are not offered.
 */
export function DowntimeFiltersBar(props: DowntimeFiltersBarProps) {
  return shownFilters(props).period ? <PeriodScopeBand {...props} /> : <ScopeBand {...props} periodWords={[]} />;
}
