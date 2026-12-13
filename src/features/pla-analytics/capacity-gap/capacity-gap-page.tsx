import { useCapacityGapReport } from '@/api/v2/queries/capacity-gap';
import type { CapacityGapReportView, CapacityGapRowView } from '@/api/v2/types/capacity-gap';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { usePlantDaysWindow } from '@/features/ux-kit/use-plant-days-window';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { AnalyticsCard } from '../components/analytics-card';
import type { AnalyticsScope } from '../model/analytics-scope';
import { profileLink } from '../model/links';
import { capacityGapQueryOf, kindLabel, showUnitColumn, unsetKinds, type CapacityGapFilters as Filters } from './capacity-gap-model';
import { CapacityGapTable } from './capacity-gap-table';
import { RateLadderCard } from './rate-ladder-card';
import { useCapacityFilters } from './use-capacity-filters';

export interface CapacityGapPageProps {
  scope: AnalyticsScope;
  onChange: (patch: Partial<AnalyticsScope>) => void;
}

const profileOf = (row: CapacityGapRowView) => profileLink(row.profileId);

/** The report at the server's start of the "As of" production day (Task 1.8b); it waits while that start loads. */
function useCapacityGapQuery(unitIds: readonly string[], filters: Filters) {
  const asOfDay = usePlantDaysWindow(filters.asOf ? { start: filters.asOf, end: filters.asOf } : null);
  return useCapacityGapReport(capacityGapQueryOf(unitIds, filters, asOfDay?.from ?? null), !filters.asOf || asOfDay !== null);
}

interface RatesCardProps {
  query: ReturnType<typeof useCapacityGapReport>;
  data: CapacityGapReportView;
  showUnit: boolean;
  profileTo?: (row: CapacityGapRowView) => string;
}

/** Every approved profile on the global table; truncation and the kinds no profile has are its one "!". */
function RatesCard({ query, data, showUnit, profileTo }: RatesCardProps) {
  const { number } = useNumberFormat();
  const unset = unsetKinds(data.items);
  return (
    <AnalyticsCard
      title="Approved rates"
      testId="capacity-gap-card"
      query={query}
      response={undefined}
      splitHead
      notices={[
        data.truncated && { text: `Only the first ${number(data.limit)} profiles are shown: choose units or products to narrow the report.`, testId: 'capacity-gap-truncated' },
        unset.length > 0 && { text: `Not set on any profile: ${unset.map(kindLabel).join(', ')}`, testId: 'capacity-not-set' },
      ]}
    >
      <CapacityGapTable rows={data.items} showUnit={showUnit} unset={unset} profileTo={profileTo} />
    </AnalyticsCard>
  );
}

/**
 * Capacity gap (plan 1.2, D-T1; owner 13 Dec 2026): the filters — units, products, As of — are the PLA header's, top
 * right; the chosen profile's rate ladder (its rates as KPI cards, then the chart), then every approved profile on the
 * global table. Nothing is inferred for a missing kind, kinds are never added together and units or timebases never
 * converted; the page reads approved master data, so nothing on it is provisional.
 */
export function CapacityGapPage({ scope }: CapacityGapPageProps) {
  const env = useEventHubEnv();
  const { canViewAnalysis } = useCapabilities();
  const [{ asOf }] = useCapacityFilters();
  const query = useCapacityGapQuery(scope.unitIds, { productIds: scope.productIds ?? [], asOf });
  const data = query.data;
  const showUnit = showUnitColumn(scope.unitIds, env.units.length);
  const profileTo = canViewAnalysis ? profileOf : undefined;
  return (
    <div className="space-y-4" data-testid="pla-capacity-gap">
      <RateLadderCard query={query} showUnit={showUnit} profileTo={profileTo} />
      {data && data.items.length > 0 && <RatesCard query={query} data={data} showUnit={showUnit} profileTo={profileTo} />}
    </div>
  );
}
