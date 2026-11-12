import type { ReactNode } from 'react';
import { ObjectSearchSelect, PageBand } from '@/features/ux-kit/band';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { useBandSummary } from '../hooks/use-band-summary';
import type { AnalyticsScope } from '../model/analytics-scope';
import { LedgerApprovedToggles } from './ledger-approved-toggles';
import { SiteFilter } from './site-filter';
import { WindowRangeControl } from './window-range-control';

export interface AnalyticsFiltersProps {
  showLedger?: boolean;
  showApproved?: boolean;
  scope: AnalyticsScope;
  onChange: (patch: Partial<AnalyticsScope>) => void;
  /** what the page shows (its mode, grouping or basis selects), placed between Units and the window */
  picker?: ReactNode;
  /** the page's export or exit at the band's far end */
  end?: ReactNode;
}

/**
 * The PLA band (owner page pattern, 11 Nov 2026): one card with the scope, server-side, in the owner's order —
 * site (selects its units), the units as a search field with a dropdown (sent when the list closes), what the page
 * shows, the window (presets and plant dates), the ledger and the revision — and the export or exit at the far end.
 * The shared controls are named by their values; the page's own picker fields keep their labels until their phase.
 * On a phone the band folds into one button that reads what it is set to (UI review X2).
 */
export function AnalyticsFilters({ scope, onChange, showLedger = true, showApproved = true, picker, end }: AnalyticsFiltersProps) {
  const env = useEventHubEnv();
  const summary = useBandSummary(scope, { showLedger, showApproved });
  return (
    <PageBand label="Analytics scope" testId="analytics-filters" end={end} summary={summary}>
      <SiteFilter unitIds={scope.unitIds} onChange={(unitIds) => onChange({ unitIds })} />
      <ObjectSearchSelect
        label="Units"
        allLabel="All units"
        manyLabel={(count) => `${count} units`}
        testId="filter-units"
        options={env.units.map((unit) => ({ value: unit.id, label: unit.name }))}
        selected={scope.unitIds}
        onChange={(unitIds) => onChange({ unitIds: [...unitIds].sort() })}
      />
      {picker}
      <WindowRangeControl scope={scope} timeZone={env.timezone} onChange={onChange} />
      <LedgerApprovedToggles ledger={scope.ledger} approvedOnly={scope.approvedOnly} showLedger={showLedger} showApproved={showApproved} onChange={onChange} />
    </PageBand>
  );
}
