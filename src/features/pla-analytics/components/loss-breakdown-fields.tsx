import type { LossTreeGroupBy, LossTreeMetricParam } from '@/api/v2/types/pla-analytics';
import { LOSS_EVENT_OEE, LOSS_EVENT_TYPES, LOSS_GROUPS, VALUE_METRICS, type AnalyticsScope, type LossEventOee, type LossEventType } from '../model/analytics-scope';
import { LOSS_EVENT_OEE_LABELS, LOSS_EVENT_TYPE_LABELS, LOSS_GROUP_BAND_LABELS, METRIC_BAND_LABELS } from '../model/display';
import { BandSelect } from './band-select';

export interface LossBreakdownFieldsProps {
  /** the shown breakdown (`tree`, `opportunities`, `loss-events`; Repeat causes has none) */
  breakdown: string;
  scope: AnalyticsScope;
  onChange: (patch: Partial<AnalyticsScope>) => void;
}

/**
 * What each loss breakdown view shows, as fields of its card head, top right (owner 13 Dec 2026: the header keeps the
 * scope, the card its own 1–3 filters), named by their options (labels for screen readers only): the loss tree's
 * grouping (lost quantity only: money is Top opportunities'), the opportunities' valuation view, the loss events' type
 * and OEE component. All sent to the server.
 */
export function LossBreakdownFields({ breakdown, scope, onChange }: LossBreakdownFieldsProps) {
  if (breakdown === 'tree') {
    return <BandSelect<LossTreeGroupBy> id="loss-group-by" label="Group by" value={scope.lossGroupBy} options={LOSS_GROUPS} labelOf={(g) => LOSS_GROUP_BAND_LABELS[g]} onChange={(lossGroupBy) => onChange({ lossGroupBy })} />;
  }
  if (breakdown === 'opportunities') {
    return <BandSelect<LossTreeMetricParam> id="value-metric" label="Valuation view" value={scope.valueMetric} options={VALUE_METRICS} labelOf={(m) => METRIC_BAND_LABELS[m]} onChange={(valueMetric) => onChange({ valueMetric })} />;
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
