import type { ReactNode } from 'react';
import { useDowntimeReport } from '@/api/v2/queries/reports';
import type { AnalyticsResponse } from '@/api/v2/types/envelopes';
import type { DowntimeReportView } from '@/api/v2/types/reports';
import { FigureStatus } from '@/features/downtime-analysis/components/figure-status';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { DurationText } from '@/features/ux-kit/duration-text';
import { KpiCard, KpiCardGrid } from '@/features/ux-kit/kpi-card';
import { Section } from '@/features/ux-kit/page-layout';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { EntityIcon } from '@/lib/icons';
import { windowStopsFilters, type EventFilterState } from '../model/event-filters';
import { toEventSearchParams } from '../model/event-url';
import { useEventHubEnv } from '../use-event-hub-env';
import { ToCodeTile } from './declared-to-code-stat';

/** Why a figure is partial: no period starts in the window at all (a day-grain plant on a shift) or some are missing. */
export const NO_PERIOD_IN_WINDOW = 'No accounting period starts in this window; choose a whole production day or a longer window.';
export const PARTIAL_PERIODS = 'Total downtime is incomplete: only calculated periods are counted.';

type Report = AnalyticsResponse<DowntimeReportView>;

/** The one "!" of the card (owner 13 Dec 2026, P01 D4), or none when the report covers every period of the window. */
function incompleteNote(report: Report | undefined): string | null {
  if (!report || (report.coverage.ratio >= 1 && report.dataQuality.missingCount === 0)) return null;
  return report.coverage.ratio === 0 ? NO_PERIOD_IN_WINDOW : PARTIAL_PERIODS;
}

function useWindowDowntime(filters: EventFilterState) {
  const env = useEventHubEnv();
  return useDowntimeReport(
    filters.from && filters.to ? { from: filters.from, to: filters.to, unitIds: filters.unitIds.length > 0 ? [...filters.unitIds].sort() : undefined } : null,
    env.timezone,
  );
}

/** The server's figure ("…" while it loads; "—" when it failed or no period starts in the window, never 0). */
function downtimeValue(report: Report | undefined, loading: boolean) {
  if (loading) return '…';
  if (!report || report.coverage.ratio === 0) return null;
  return <DurationText seconds={report.data.total} />;
}

export interface WindowFiguresCardProps {
  filters: EventFilterState;
  declared?: boolean;
  /** opt-in: a small label on the title's line after the status (the Event Hub's "Current stops: none open") */
  aside?: ReactNode;
}

/**
 * Page 29 rulings 5–8 on the P01 KPI cards (owner 13 Dec 2026): Total downtime of the list's units and window from the
 * server (union seconds of the calculated periods starting in the window, plan 2.7; never summed from loaded rows) and
 * the to-code count, label, icon and value only, each card opening its rows in the list below. The title carries the
 * Provisional / Approved badge and the page's aside; the "!" when the figure is partial sits at the head's right end.
 */
export function WindowFiguresCard({ filters, declared = false, aside }: WindowFiguresCardProps) {
  const query = useWindowDowntime(filters);
  const report = query.data;
  const note = incompleteNote(report);
  const state = dataStateOf(query);
  const stops = { search: `?${toEventSearchParams(windowStopsFilters(filters)).toString()}` };
  const titleAside = (
    <span className="inline-flex flex-wrap items-center gap-2">
      {report && <FigureStatus provisional={report.isProvisional} testId="quick-stats-status" />}
      {aside}
    </span>
  );
  const notices = note ? <WarnGlyph text={note} testId="quick-stats-note" /> : undefined;
  return (
    <Section framed title="Window figures" titleAside={titleAside} notices={notices} attributes={{ 'data-testid': 'quick-stats' }}>
      <KpiCardGrid columns={4}>
        <KpiCard
          label="Total downtime"
          value={downtimeValue(report, state === 'loading')}
          to={stops}
          icon={EntityIcon.stop}
          iconTone="danger"
          caption="Stop time in the calculated periods that start in this window; opens these stops"
          testId="quick-stats-downtime"
        />
        <ToCodeTile filters={filters} declared={declared} />
      </KpiCardGrid>
      {state !== 'loading' && state !== 'ready' && <DataState state={state} error={query.error} onRetry={() => void query.refetch()} />}
    </Section>
  );
}
