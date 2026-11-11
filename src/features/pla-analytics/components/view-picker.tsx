import { useSearchParams } from 'react-router-dom';
import type { TrendGroup } from '@/api/v2/types/pla-analytics';
import type { PlaView } from '@/features/analysis-navigation/analysis-pages';
import { useLossAccountingMode } from '@/features/accounting-mode/use-loss-accounting-mode';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { OEE_POLICIES, TREND_GROUPS, type AnalyticsScope, type OeePolicy } from '../model/analytics-scope';
import { TREND_BAND_LABELS } from '../model/display';
import { breakdownModesFor } from '../model/money-access';
import { BREAKDOWN_MODES, INSPECTION_MODES, resolveView, TREND_POLICY_LABELS, trendViewsFor, VALUATION_MODES } from '../model/view-modes';
import { BandSelect } from './band-select';
import { LossBreakdownFields } from './loss-breakdown-fields';
import { ModeField } from './mode-field';

export interface ViewPickerProps {
  view: PlaView;
  scope: AnalyticsScope;
  onChange: (patch: Partial<AnalyticsScope>) => void;
}

/** What the page shows — its mode, trend grouping and OEE policy, or valuation basis — as filter-bar fields after Units. */
export function ViewPicker({ view, scope, onChange }: ViewPickerProps) {
  const { canViewMoney } = useCapabilities();
  if (view === 'losses') return <LossFields scope={scope} onChange={onChange} canViewMoney={canViewMoney} />;
  if (view === 'reconciliation') return <ModeField param="inspection" label="Inspect" options={INSPECTION_MODES} />;
  if (view === 'valuation') return <ModeField param="valuation" label="Valuation basis" options={VALUATION_MODES} />;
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
 * policy on the three OEE views. The views are the row under the tabs; a declared plant has the unaccounted view only.
 */
function TrendFields({ scope, onChange }: Omit<ViewPickerProps, 'view'>) {
  const [params] = useSearchParams();
  const { isDeclared } = useLossAccountingMode();
  const view = resolveView(trendViewsFor(isDeclared), params.get('series'));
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
