import { useOeeReport } from '@/api/v2/queries/reports';
import type { KpiAggregateView } from '@/api/v2/types/reports';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { AnalyticsCard } from '@/features/pla-analytics/components/analytics-card';
import { ReadingsGlyph } from '@/features/pla-analytics/components/readings-note';
import { unavailableReason } from '@/features/pla-analytics/dashboard/kpi-unavailable';
import { OPERATIONAL_LABEL, oeeTileValue } from '@/features/pla-analytics/dashboard/oee-tile-model';
import { oeeQuery, type AnalyticsScope } from '@/features/pla-analytics/model/analytics-scope';
import { findKpi, QUALITY_STATE_LABELS } from '@/features/pla-analytics/model/display';
import { hasReadingsOee } from '@/features/pla-analytics/model/readings-note';
import { reportText } from '@/features/pla-analytics/model/report-text';
import { ruleHelpOf } from '@/features/pla-analytics/reports/report-help';
import { KpiCard, KpiCardGrid, type KpiCardProps } from '@/features/ux-kit/kpi-card';
import { ProvisionalMark } from '@/features/ux-kit/report-look';
import { useCalendarPreference } from '@/lib/dates';
import { EntityIcon, StatusIcon } from '@/lib/icons';
import { OPS_REPORT_HELP } from '../model/ops-report-help';

interface OeeFigure {
  id: 'operational' | 'availability' | 'performance' | 'quality';
  metric: string;
  label: string;
  icon: KpiCardProps['icon'];
  meaning: string;
}

/** The four operational figures in the order OEE, Availability, Performance, Quality (the reconciled OEE is not part of R1). */
const FIGURES: readonly OeeFigure[] = [
  { id: 'operational', metric: 'oee', label: 'OEE', icon: EntityIcon.oee, meaning: 'Availability × performance × quality of the same periods' },
  { id: 'availability', metric: 'availability', label: 'Availability', icon: StatusIcon.time, meaning: 'Run time ÷ planned production time' },
  { id: 'performance', metric: 'performance', label: 'Performance', icon: EntityIcon.signal, meaning: 'Output ÷ output at the reference rate over the run time' },
  { id: 'quality', metric: 'quality', label: 'Quality', icon: EntityIcon.product, meaning: 'Good output ÷ total output' },
];

/** The figure as the server gives it, with its Provisional marker (Revision = Provisional) — or null for "—". */
function FigureValue({ view }: { view: KpiAggregateView | undefined }) {
  const { digits } = useCalendarPreference();
  const text = oeeTileValue(view, digits);
  if (text === null) return null;
  return (
    <>
      <span data-testid="oee-tile-value">{text}</span>
      <ProvisionalMark when={view?.quality === 'provisional'} />
    </>
  );
}

/** One OEE figure as a KPI card (owner P01): label, icon and value; the meaning and a missing value's reason on hover. */
function OeeFigureCard({ figure, view }: { figure: OeeFigure; view: KpiAggregateView | undefined }) {
  const reason = unavailableReason(view);
  const aboveHundred = view?.value != null && view.quality === 'exception';
  return (
    <KpiCard
      label={figure.label}
      value={reason === null ? <FigureValue view={view} /> : null}
      icon={figure.icon}
      iconTone="info"
      caption={reason === null ? figure.meaning : `${figure.meaning} · ${reason}`}
      alert={aboveHundred ? QUALITY_STATE_LABELS.exception : undefined}
      testId={`dashboard-oee-${figure.id}-tile`}
    />
  );
}

/**
 * The operational OEE of the report's days with its availability, performance and quality as KPI cards, in a card titled
 * "OEE" (the Reports page's word for the policy label). A unit that declares its losses shows OEE from its declared
 * production (PLA actual good tonnes over the ideal; performance and quality blank): the card's "!" says so (owner 2026-12-12).
 */
export function DailyOeeCard({ scope }: { scope: AnalyticsScope }) {
  const env = useEventHubEnv();
  const query = useOeeReport(oeeQuery(scope, 'unit', 'operational'), env.timezone);
  const data = query.data?.data;
  return (
    <AnalyticsCard
      title={reportText(data?.label ?? OPERATIONAL_LABEL)}
      testId="dashboard-oee-operational"
      query={query}
      response={query.data}
      approvedOnly={scope.approvedOnly}
      provisionalRows
      help={ruleHelpOf(OPS_REPORT_HELP.dailyOee)}
      titleAside={hasReadingsOee(data) ? <ReadingsGlyph report={data} /> : undefined}
    >
      <KpiCardGrid columns={4}>
        {FIGURES.map((figure) => (
          <OeeFigureCard key={figure.id} figure={figure} view={findKpi(data?.total, figure.metric)} />
        ))}
      </KpiCardGrid>
    </AnalyticsCard>
  );
}
