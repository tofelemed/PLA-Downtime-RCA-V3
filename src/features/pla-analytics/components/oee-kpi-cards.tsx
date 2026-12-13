import type { OeeReportView } from '@/api/v2/types/reports';
import { KpiCard, KpiCardGrid } from '@/features/ux-kit/kpi-card';
import { useCalendarPreference } from '@/lib/dates';
import { EntityIcon, StatusIcon, type AppIcon } from '@/lib/icons';
import { sharedUnavailableReason, unavailableReason } from '../dashboard/kpi-unavailable';
import type { AnalyticsScope, OeePolicy } from '../model/analytics-scope';
import { findKpi, kpiText, OEE_METRIC_LABELS, QUALITY_STATE_LABELS } from '../model/display';
import { OEE_TILE_COMPONENTS, oeeKpiCaption, oeeMetricOf, oeeTileDrills, type OeeTileComponent } from '../model/oee-card';

/** What each card measures: the gauge for OEE, time for Availability, the rate for Performance, good product for Quality. */
const ICONS: Readonly<Record<OeeTileComponent, AppIcon>> = {
  oee: EntityIcon.oee,
  availability: StatusIcon.time,
  performance: EntityIcon.event,
  quality: EntityIcon.product,
};

export interface OeeKpiCardsProps {
  report: OeeReportView;
  policy: OeePolicy;
  scope: AnalyticsScope;
}

/**
 * The four OEE figures as KPI cards (owner 12 and 13 Dec 2026): label, icon and value only; the meaning — and why a figure
 * is missing — on hover; the whole card opens the rows behind it. A missing figure is "—", never a default; a reason all
 * four share is the card's "!" (`sharedReasonLine`), so each hover then says only "Not available". "Above 100 %" is the
 * card's alert.
 */
export function OeeKpiCards({ report, policy, scope }: OeeKpiCardsProps) {
  const { digits } = useCalendarPreference();
  const drills = oeeTileDrills(scope, policy);
  const views = OEE_TILE_COMPONENTS.map((component) => findKpi(report.total, oeeMetricOf(policy, component)));
  const shared = sharedUnavailableReason(views) !== null;
  return (
    <KpiCardGrid columns={4} testId={`oee-${policy}-kpis`}>
      {OEE_TILE_COMPONENTS.map((component, index) => {
        const view = views[index];
        const missing = unavailableReason(view) !== null;
        const reason = missing ? (shared ? 'Not available' : kpiText(view, digits)) : null;
        return (
          <KpiCard
            key={component}
            label={OEE_METRIC_LABELS[component]}
            value={missing ? null : kpiText(view, digits)}
            icon={ICONS[component]}
            iconTone={component === 'oee' ? 'info' : 'neutral'}
            caption={oeeKpiCaption(policy, component, reason)}
            alert={!missing && view?.quality === 'exception' ? QUALITY_STATE_LABELS.exception : undefined}
            to={drills[component].to}
            testId={`oee-${policy}-${component}`}
          />
        );
      })}
    </KpiCardGrid>
  );
}
