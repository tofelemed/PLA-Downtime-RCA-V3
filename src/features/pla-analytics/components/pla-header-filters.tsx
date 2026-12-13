import type { ReactNode } from 'react';
import { ObjectSearchSelect } from '@/features/ux-kit/band';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { usePlantClockDay } from '@/features/ux-kit/use-plant-clock-day';
import type { AnalyticsScope } from '../model/analytics-scope';
import { ReportRangeControl } from '../reports/report-range-control';
import { LedgerApprovedToggles } from './ledger-approved-toggles';
import { ProductFilter } from './product-filter';

export interface PlaHeaderFiltersProps {
  scope: AnalyticsScope;
  onChange: (patch: Partial<AnalyticsScope>) => void;
  /** the page's own range is in force (the header window does not apply) */
  custom: boolean;
  onClearCustom: () => void;
  /** what the page shows (its mode, grouping or basis selects), after Units */
  picker?: ReactNode;
  showLedger: boolean;
  showApproved: boolean;
  showProducts: boolean;
}

/**
 * The PLA filters in the page header, top right (owner 13 Dec 2026): units, products where the page reads them, the
 * page's own picker, the dates (the header window's days, or a range picked from the calendar that overrides it here),
 * the ledger and the revision. The window itself is the header's (owner P01 D2); the site is the header hierarchy.
 */
export function PlaHeaderFilters({ scope, onChange, custom, onClearCustom, picker, showLedger, showApproved, showProducts }: PlaHeaderFiltersProps) {
  const env = useEventHubEnv();
  const dayStart = usePlantClockDay().dayStart;
  return (
    <div className="flex flex-wrap items-center justify-end gap-2" role="group" aria-label="Analytics scope" data-testid="analytics-filters">
      <ObjectSearchSelect
        label="Units"
        allLabel="All units"
        manyLabel={(count) => `${count} units`}
        testId="filter-units"
        options={env.units.map((unit) => ({ value: unit.id, label: unit.name }))}
        selected={scope.unitIds}
        onChange={(unitIds) => onChange({ unitIds: [...unitIds].sort() })}
      />
      <ProductFilter shown={showProducts} selected={scope.productIds} onChange={(productIds) => onChange({ productIds })} />
      {picker}
      <ReportRangeControl scope={scope} custom={custom} timeZone={env.timezone} dayStart={dayStart} onChange={onChange} onClear={onClearCustom} />
      <LedgerApprovedToggles ledger={scope.ledger} approvedOnly={scope.approvedOnly} showLedger={showLedger} showApproved={showApproved} onChange={onChange} />
    </div>
  );
}
