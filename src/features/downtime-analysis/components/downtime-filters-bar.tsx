import { ObjectSearchSelect } from '@/features/ux-kit/band';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import type { ViewSlots } from '@/features/pla-analytics/components/view-slots-context';
import { ControlPlaceProvider } from '@/features/ux-kit/controls/control-place';
import { PageDatesChip } from '@/features/ux-kit/global-window';
import type { DowntimeFilters } from '../model/downtime-filters';
import type { DowntimeFilterScope } from '../model/page-settings';
import { shownFilters } from '../model/shown-filters';
import { MicroStopsToggle, RevisionSelect, ScheduleSelect, TrendSelect } from './band-selects';
import { PeriodSelectionFilters } from './period-selection-filters';

export interface DowntimeFiltersBarProps {
  scope?: DowntimeFilterScope;
  showTrend?: boolean;
  showSchedule?: boolean;
  filters: DowntimeFilters;
  onChange: (patch: Partial<DowntimeFilters>) => void;
  /** drops a link's dates (the header window applies again); null or absent while the header window is in force */
  onClearDates?: (() => void) | null;
  /**
   * a page with a row of views (owner 13 Dec 2026, the PLA pattern): the filters are one full-width row under the title,
   * left aligned, the view's own fields after them and the view's action at the row's end
   */
  row?: Pick<ViewSlots, 'fieldsRef' | 'actionRef'>;
  /** the filters sit top right in the page header (a page without views and at most three filters): no full-width row */
  topRight?: boolean;
}

/** The bar's place: top right in the page header, or a full-width left-aligned row under the title. */
function placeOf(topRight: boolean) {
  if (topRight) return { 'data-place': 'top-right', className: 'flex flex-wrap items-center justify-end gap-2' };
  return { 'data-place': 'row', className: 'flex w-full flex-wrap items-center justify-start gap-2' };
}

/** The units, the search field of the scope. */
function UnitsField({ filters, onChange }: Pick<DowntimeFiltersBarProps, 'filters' | 'onChange'>) {
  const env = useEventHubEnv();
  return (
    <ObjectSearchSelect
      label="Units"
      allLabel="All units"
      manyLabel={(count) => `${count} units`}
      testId="filter-units"
      options={env.units.map((unit) => ({ value: unit.id, label: unit.name }))}
      selected={filters.unitIds}
      onChange={(unitIds) => onChange({ unitIds: [...unitIds].sort() })}
    />
  );
}

/**
 * The Downtime filters (owner 13 Dec 2026, the PLA pattern): one full-width row under the title, left aligned (more than
 * three filters never go top right); on a page with a row of views the view's own fields follow (`row`). Units, then the products / shifts / crews, "Clear dates ×" while a
 * link's dates override the header window (the window itself is the header's, round 3), the revision, the schedule class,
 * the trend step and micro-stops. Filters that do not apply to the page's figures are not offered; every filter keeps
 * its URL parameter. No export: Reports exports.
 */
export function DowntimeFiltersBar(props: DowntimeFiltersBarProps) {
  const { filters, onChange, onClearDates, row, topRight = false } = props;
  const shown = shownFilters(props);
  return (
    <div role="group" aria-label="Downtime scope" data-testid="downtime-filters" {...placeOf(topRight)}>
      <ControlPlaceProvider place="header">
        <UnitsField filters={filters} onChange={onChange} />
        {shown.period && <PeriodSelectionFilters filters={filters} onChange={onChange} />}
        {onClearDates && <PageDatesChip onClear={onClearDates} testId="downtime-dates-clear" />}
        {shown.revision && <RevisionSelect approvedOnly={filters.approvedOnly} onChange={onChange} />}
        {shown.schedule && <ScheduleSelect value={filters.scheduleClass} onChange={onChange} />}
        {shown.trend && <TrendSelect value={filters.trendBy} onChange={onChange} />}
        {shown.micro && <MicroStopsToggle checked={filters.includeMicroStops} onChange={onChange} />}
        {row && (
          <>
            <span ref={row.fieldsRef} className="contents" data-testid="view-fields" />
            <span ref={row.actionRef} className="ms-auto flex items-center empty:hidden" data-testid="view-action" />
          </>
        )}
      </ControlPlaceProvider>
    </div>
  );
}
