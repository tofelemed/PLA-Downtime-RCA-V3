import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { ObjectSearchSelect } from '@/features/ux-kit/band';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { ControlPlaceProvider } from '@/features/ux-kit/controls/control-place';
import { PageDatesChip } from '@/features/ux-kit/global-window';
import type { AnalyticsScope } from '../model/analytics-scope';
import { LedgerApprovedToggles } from './ledger-approved-toggles';
import { ProductFilter } from './product-filter';
import type { ViewSlots } from './view-slots-context';

export interface PlaHeaderFiltersProps {
  scope: AnalyticsScope;
  onChange: (patch: Partial<AnalyticsScope>) => void;
  /** a link's dates are in force (the header window does not apply) */
  custom: boolean;
  onClearCustom: () => void;
  /** what the page shows (its mode, grouping or basis selects), after Units */
  picker?: ReactNode;
  showLedger: boolean;
  showApproved: boolean;
  showProducts: boolean;
  /**
   * a page with a row of views (owner 13 Dec 2026, round 2): the filters are one full-width row under the title, left
   * aligned, the page's picker and the view's own fields after the revision and the view's action at the row's end
   */
  row?: Pick<ViewSlots, 'fieldsRef' | 'actionRef'>;
}

/**
 * The PLA filters in the page header, top right (owner 13 Dec 2026), or the full-width row under the title on a page of
 * views (`row`): units, products where the page reads them, the page's own picker, the ledger and the revision. The
 * window — a preset or a custom range — is the header's (owner P01 D2; round 3), with "Clear dates ×" only while a
 * link's dates override it here; the site is the header hierarchy.
 */
export function PlaHeaderFilters({ scope, onChange, custom, onClearCustom, picker, showLedger, showApproved, showProducts, row }: PlaHeaderFiltersProps) {
  const env = useEventHubEnv();
  return (
    <div className={cn('flex flex-wrap items-center gap-2', row ? 'w-full justify-start' : 'justify-end')} role="group" aria-label="Analytics scope" data-testid="analytics-filters">
      <ControlPlaceProvider place="header">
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
        {!row && picker}
        {custom && <PageDatesChip onClear={onClearCustom} testId="report-custom-clear" />}
        <LedgerApprovedToggles ledger={scope.ledger} approvedOnly={scope.approvedOnly} showLedger={showLedger} showApproved={showApproved} onChange={onChange} />
        {row && (
          <>
            {picker}
            <span ref={row.fieldsRef} className="contents" data-testid="view-fields" />
            <span ref={row.actionRef} className="ms-auto flex items-center empty:hidden" data-testid="view-action" />
          </>
        )}
      </ControlPlaceProvider>
    </div>
  );
}
