import { useSearchParams } from 'react-router-dom';
import type { TrendGroup } from '@/api/v2/types/pla-analytics';
import type { PlaView } from '@/features/analysis-navigation/analysis-pages';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { OEE_POLICIES, TREND_GROUPS, type AnalyticsScope, type OeePolicy } from '../model/analytics-scope';
import { TREND_BAND_LABELS } from '../model/display';
import { breakdownModesFor } from '../model/money-access';
import { valuationChoice, valuationViewLabel } from '../model/valuation-card';
import { BREAKDOWN_MODES, resolveView, TREND_POLICY_LABELS, trendViewsFor, VALUATION_MODES } from '../model/view-modes';
import { BandSelect } from './band-select';
import { LossBreakdownFields } from './loss-breakdown-fields';

export interface ViewPickerProps {
  view: PlaView;
  scope: AnalyticsScope;
  onChange: (patch: Partial<AnalyticsScope>) => void;
}

/** What the page shows — its mode, trend grouping and OEE policy, or valuation view — as filter-bar fields after Units; the Reconciliation inspections are the row of views (page 6 ruling 1). */
export function ViewPicker({ view, scope, onChange }: ViewPickerProps) {
  const { canViewMoney } = useCapabilities();
  if (view === 'losses') return <LossFields scope={scope} onChange={onChange} canViewMoney={canViewMoney} />;
  if (view === 'valuation') return <ValuationField />;
  if (view === 'trends') return <TrendFields scope={scope} onChange={onChange} />;
  return null;
}

function LossFields({ scope, onChange, canViewMoney }: Omit<ViewPickerProps, 'view'> & { canViewMoney: boolean }) {
  const [params] = useSearchParams();
  const breakdown = resolveView(breakdownModesFor(BREAKDOWN_MODES, canViewMoney), params.get('breakdown'));
  return (
    // the views themselves are the row under the tabs (owner D8); the band keeps each view's own fields
    <LossBreakdownFields breakdown={breakdown} scope={scope} onChange={onChange} />
  );
}

/**
 * The Trends band fields (page 4 rulings 1–3), named by their options: Trend by on the two "over time" views, the OEE
 * policy on the three OEE views. The views are the row under the tabs.
 */
function TrendFields({ scope, onChange }: Omit<ViewPickerProps, 'view'>) {
  const [params] = useSearchParams();
  const view = resolveView(trendViewsFor(), params.get('series'));
  return (
    <>
      {(view === 'oee' || view === 'residual') && (
        <BandSelect<TrendGroup> id="trend-by" label="Trend by" value={scope.trendBy} options={TREND_GROUPS} labelOf={(group) => TREND_BAND_LABELS[group]} onChange={(trendBy) => onChange({ trendBy })} />
      )}
      {view !== 'residual' && (
        <BandSelect<OeePolicy> id="trend-policy" label="OEE policy" value={scope.policy} options={OEE_POLICIES} labelOf={(policy) => TREND_POLICY_LABELS[policy]} onChange={(policy) => onChange({ policy })} />
      )}
    </>
  );
}

const VALUATION_VIEWS = { param: 'valuation', options: VALUATION_MODES } as const;
const VALUATION_VALUES = VALUATION_MODES.map((mode) => mode.value);

/**
 * The valuation view (page 7 rulings 1–3), named by its options, "Valuation view" for screen readers; `?valuation=` keeps
 * the choice, and the first option (Contribution margin) leaves it out.
 */
function ValuationField() {
  const [params, setParams] = useLatestSearchParams();
  // laid onto the address written last, so a scope change made just before is kept (filter race)
  const choose = (next: string) =>
    setParams((latest) => {
      const copy = new URLSearchParams(latest);
      if (next === VALUATION_VIEWS.options[0]?.value) copy.delete(VALUATION_VIEWS.param);
      else copy.set(VALUATION_VIEWS.param, next);
      return copy;
    });
  return (
    <BandSelect<string>
      id="valuation-view"
      label="Valuation view"
      value={valuationChoice(params.get('valuation'))}
      options={VALUATION_VALUES}
      labelOf={valuationViewLabel}
      onChange={choose}
    />
  );
}
