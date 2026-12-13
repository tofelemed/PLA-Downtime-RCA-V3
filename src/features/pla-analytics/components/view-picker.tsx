import type { TrendGroup } from '@/api/v2/types/pla-analytics';
import type { PlaView } from '@/features/analysis-navigation/analysis-pages';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { OEE_POLICIES, TREND_GROUPS, type AnalyticsScope, type OeePolicy } from '../model/analytics-scope';
import { TREND_BAND_LABELS } from '../model/display';
import { valuationChoice, valuationViewLabel } from '../model/valuation-card';
import { resolveView, TREND_POLICY_LABELS, trendViewsFor, VALUATION_MODES } from '../model/view-modes';
import { BandSelect } from './band-select';

export interface ViewPickerProps {
  view: PlaView;
  scope: AnalyticsScope;
  onChange: (patch: Partial<AnalyticsScope>) => void;
}

/**
 * What the page shows — its trend grouping and OEE policy, or valuation view — as filter-bar fields after Units; the
 * Reconciliation inspections are the row of views (page 6 ruling 1). Loss breakdown's views place their own fields in
 * the filter row themselves (`ViewFields`: their unit choice depends on the data they read).
 */
export function ViewPicker({ view, scope, onChange }: ViewPickerProps) {
  if (view === 'valuation') return <ValuationField />;
  if (view === 'trends') return <TrendFields scope={scope} onChange={onChange} />;
  return null;
}

/**
 * The Trends band fields (page 4 rulings 1–3), named by their options: Trend by on the two "over time" views, the OEE
 * policy on the three OEE views. The views are the row under the tabs.
 */
function TrendFields({ scope, onChange }: Omit<ViewPickerProps, 'view'>) {
  const [params] = useLatestSearchParams();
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
