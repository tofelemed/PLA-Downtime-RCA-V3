import type { ReactNode } from 'react';
import { ObjectSearchSelect, PageBand, type BandSecondLine } from '@/features/ux-kit/band';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { useBandSummary } from '../hooks/use-band-summary';
import type { AnalyticsScope } from '../model/analytics-scope';
import { LedgerApprovedToggles } from './ledger-approved-toggles';
import { ProductFilter } from './product-filter';
import { SiteFilter } from './site-filter';
import { WindowRangeControl } from './window-range-control';

export interface AnalyticsFiltersProps {
  showLedger?: boolean;
  showApproved?: boolean;
  /** opt-in (5.8, F11): the product field beside Units, on the pages whose reports keep only the chosen products' lines */
  showProducts?: boolean;
  scope: AnalyticsScope;
  onChange: (patch: Partial<AnalyticsScope>) => void;
  /** what the page shows (its mode, grouping or basis selects), placed between Units and the window */
  picker?: ReactNode;
  /** the page's export or exit at the band's far end */
  end?: ReactNode;
  /** opt-in (Reports, page 40 ruling 2): the band's accessible name; "Analytics scope" by default */
  label?: string;
  /**
   * opt-in (Reports, page 40 ruling 2): a second line for what the page shows (report type, report, its own controls);
   * its summary joins the band's phone summary ("All units · 14 Oct – 12 Nov · Approved only · Daily production")
   */
  second?: BandSecondLine;
  /** opt-in (Reports, page 40 ruling 4): the page reads no window (one shift, one month): line 1 and the phone summary drop it */
  hideWindow?: boolean;
  /** opt-in (Reports): the test ids of the units field and the revision select ("filter-units", "pla-approved" by default) */
  testIds?: { units: string; revision: string };
}

/**
 * The PLA band (owner page pattern, 11 Nov 2026): one card with the scope, server-side, in the owner's order —
 * site (selects its units), the units as a search field with a dropdown (sent when the list closes), what the page
 * shows, the window (presets and plant dates), the ledger and the revision — and the export or exit at the far end.
 * The shared controls are named by their values; the page's own picker fields keep their labels until their phase.
 * On a phone the band folds into one button that reads what it is set to (UI review X2). The PLA pages use none of the
 * opt-ins; Reports adds its label, second line and window rule (page 40).
 */
export function AnalyticsFilters({ scope, onChange, showLedger = true, showApproved = true, showProducts, picker, end, label = 'Analytics scope', second, hideWindow = false, testIds }: AnalyticsFiltersProps) {
  const env = useEventHubEnv();
  const scopeSummary = useBandSummary(scope, { showLedger, showApproved, showWindow: !hideWindow });
  const summary = second ? `${scopeSummary} · ${second.summary}` : scopeSummary;
  return (
    <PageBand label={label} testId="analytics-filters" end={end} summary={summary} second={second}>
      <SiteFilter unitIds={scope.unitIds} onChange={(unitIds) => onChange({ unitIds })} />
      <ObjectSearchSelect
        label="Units"
        allLabel="All units"
        manyLabel={(count) => `${count} units`}
        testId={testIds?.units ?? 'filter-units'}
        options={env.units.map((unit) => ({ value: unit.id, label: unit.name }))}
        selected={scope.unitIds}
        onChange={(unitIds) => onChange({ unitIds: [...unitIds].sort() })}
      />
      <ProductFilter shown={showProducts} selected={scope.productIds} onChange={(productIds) => onChange({ productIds })} />
      {picker}
      {!hideWindow && <WindowRangeControl scope={scope} timeZone={env.timezone} onChange={onChange} />}
      <LedgerApprovedToggles ledger={scope.ledger} approvedOnly={scope.approvedOnly} showLedger={showLedger} showApproved={showApproved} onChange={onChange} revisionTestId={testIds?.revision} />
    </PageBand>
  );
}
