import type { LossTreeGroupBy, LossTreeMetricParam } from '@/api/v2/types/pla-analytics';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { LOSS_EVENT_OEE, LOSS_EVENT_TYPES, LOSS_GROUPS, VALUE_METRICS, type AnalyticsScope, type LossEventOee, type LossEventType } from '../model/analytics-scope';
import { LOSS_EVENT_OEE_LABELS, LOSS_EVENT_TYPE_LABELS, LOSS_GROUP_BAND_LABELS, METRIC_BAND_LABELS } from '../model/display';
import { lossMetricsFor, scopeForMoneyAccess } from '../model/money-access';
import { BandSelect } from './band-select';

export interface LossBreakdownFieldsProps {
  /** the shown breakdown (`tree`, `opportunities`, `repeat-causes`, `loss-events`) */
  breakdown: string;
  scope: AnalyticsScope;
  onChange: (patch: Partial<AnalyticsScope>) => void;
}

/**
 * What each loss breakdown view shows, as band fields named by their options (labels for screen readers only):
 * the loss tree's grouping and metric, the opportunities' valuation view, or the loss events' type and OEE
 * component (owner D8). All sent to the server.
 */
export function LossBreakdownFields({ breakdown, scope, onChange }: LossBreakdownFieldsProps) {
  const { canViewMoney } = useCapabilities();
  if (breakdown === 'tree') {
    return (
      <>
        <BandSelect<LossTreeGroupBy> id="loss-group-by" label="Group by" value={scope.lossGroupBy} options={LOSS_GROUPS} labelOf={(g) => LOSS_GROUP_BAND_LABELS[g]} onChange={(lossGroupBy) => onChange({ lossGroupBy })} />
        <BandSelect<LossTreeMetricParam> id="loss-metric" label="Metric" value={scopeForMoneyAccess(scope, canViewMoney).lossMetric} options={lossMetricsFor(canViewMoney)} labelOf={(m) => METRIC_BAND_LABELS[m]} onChange={(lossMetric) => onChange({ lossMetric })} />
      </>
    );
  }
  if (breakdown === 'opportunities') {
    return <BandSelect<LossTreeMetricParam> id="value-metric" label="Value" value={scope.valueMetric} options={VALUE_METRICS} labelOf={(m) => METRIC_BAND_LABELS[m]} onChange={(valueMetric) => onChange({ valueMetric })} />;
  }
  if (breakdown === 'loss-events') {
    return (
      <>
        <BandSelect<LossEventType> id="loss-event-type" label="Event type" value={scope.eventType} options={LOSS_EVENT_TYPES} labelOf={(t) => LOSS_EVENT_TYPE_LABELS[t]} onChange={(eventType) => onChange({ eventType })} />
        <BandSelect<LossEventOee> id="loss-event-oee" label="OEE component" value={scope.eventOee} options={LOSS_EVENT_OEE} labelOf={(c) => LOSS_EVENT_OEE_LABELS[c]} onChange={(eventOee) => onChange({ eventOee })} />
      </>
    );
  }
  return null;
}
