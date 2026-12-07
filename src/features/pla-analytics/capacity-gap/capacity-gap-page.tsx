import { useSearchParams } from 'react-router-dom';
import { useCapacityGapReport } from '@/api/v2/queries/capacity-gap';
import type { CapacityGapRowView } from '@/api/v2/types/capacity-gap';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { usePlantDaysWindow } from '@/features/ux-kit/use-plant-days-window';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { WarningNote } from '@/features/ux-kit/report-look';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { formatShortDateTime, useCalendarPreference } from '@/lib/dates';
import { AnalyticsCard } from '../components/analytics-card';
import { ScopeActions } from '../components/scope-actions';
import type { AnalyticsScope } from '../model/analytics-scope';
import { profileLink } from '../model/links';
import { CapacityGapFilters } from './capacity-gap-filters';
import { capacityGapHelp } from './capacity-gap-help';
import { capacityGapQueryOf, inForceText, kindLabel, parseCapacityFilters, showUnitColumn, unsetKinds, type CapacityGapFilters as Filters } from './capacity-gap-model';
import { CapacityGapTable } from './capacity-gap-table';

export interface CapacityGapPageProps {
  scope: AnalyticsScope;
  onChange: (patch: Partial<AnalyticsScope>) => void;
}

const profileOf = (row: CapacityGapRowView) => profileLink(row.profileId);

/** The page's own filters in the URL (`products=`, `asOf=`); units are the shared PLA scope. */
function useCapacityFilters(): [Filters, (patch: Partial<Filters>) => void] {
  const [params, setParams] = useSearchParams();
  const filters = parseCapacityFilters(params);
  const setFilters = (patch: Partial<Filters>) => {
    const next = { ...filters, ...patch };
    const search = new URLSearchParams(params);
    if (next.productIds.length > 0) search.set('products', next.productIds.join(','));
    else search.delete('products');
    if (next.asOf) search.set('asOf', next.asOf);
    else search.delete('asOf');
    setParams(search, { replace: true });
  };
  return [filters, setFilters];
}

/** The report at the server's start of the "As of" production day (Task 1.8b); it waits while that start loads. */
function useCapacityGapQuery(unitIds: readonly string[], filters: Filters) {
  const asOfDay = usePlantDaysWindow(filters.asOf ? { start: filters.asOf, end: filters.asOf } : null);
  return useCapacityGapReport(capacityGapQueryOf(unitIds, filters, asOfDay?.from ?? null), !filters.asOf || asOfDay !== null);
}

/**
 * Capacity gap (plan 1.2, D-T1; page 8): the band (units, products, as of, the exit) and one card with the approved rate
 * kinds of each unit and product side by side and the server's steps and ratios; the instant read is the card header's
 * line (UI review 8.4), so the last tab has no foot strip. Kinds no profile has are named once above the table (8.1).
 * Nothing is inferred for a missing kind, kinds are never added together and units or timebases never converted.
 */
export function CapacityGapPage({ scope, onChange }: CapacityGapPageProps) {
  const env = useEventHubEnv();
  const pref = useCalendarPreference();
  const { canViewAnalysis } = useCapabilities();
  const { number } = useNumberFormat();
  const [filters, setFilters] = useCapacityFilters();
  const query = useCapacityGapQuery(scope.unitIds, filters);
  const data = query.data;
  const dateOpts = { timeZone: env.timezone, ...pref };
  const { info, help } = capacityGapHelp({ asOfText: data ? formatShortDateTime(data.asOf, dateOpts) : null });
  const unset = data ? unsetKinds(data.items) : [];
  return (
    <div className="space-y-5" data-testid="pla-capacity-gap">
      <CapacityGapFilters unitIds={scope.unitIds} filters={filters} onUnits={(unitIds) => onChange({ unitIds })} onFilters={setFilters} end={<ScopeActions scope={scope} view="capacity" />} />
      <AnalyticsCard
        title="Capacity gap"
        titleHidden
        basis={data ? inForceText(data.at, dateOpts) : undefined}
        testId="capacity-gap-card"
        query={query}
        response={undefined}
        isEmpty={data?.items.length === 0}
        emptyText="No approved production profile is in force for these units and products at this date."
        info={info}
        help={help}
      >
        {data?.truncated && (
          <WarningNote lead={`Only the first ${number(data.limit)} profiles are shown:`} testId="capacity-gap-truncated">
            choose units or products to narrow the report.
          </WarningNote>
        )}
        {unset.length > 0 && (
          <WarningNote lead="Not set on any profile:" testId="capacity-not-set">
            {unset.map(kindLabel).join(', ')}
          </WarningNote>
        )}
        {data && <CapacityGapTable rows={data.items} showUnit={showUnitColumn(scope.unitIds, env.units.length)} unset={unset} profileTo={canViewAnalysis ? profileOf : undefined} />}
      </AnalyticsCard>
    </div>
  );
}
