import { useDowntimeReport } from '@/api/v2/queries/reports';
import type { AnalyticsResponse } from '@/api/v2/types/envelopes';
import type { DowntimeReportView } from '@/api/v2/types/reports';
import { KpiTile, KpiTileRow } from '@/features/pla-analytics/dashboard/kpi-tile';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { DurationText } from '@/features/ux-kit/duration-text';
import { Section } from '@/features/ux-kit/page-layout';
import { WarningNote } from '@/features/ux-kit/report-look/warning-note';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { windowStopsFilters, type EventFilterState } from '../model/event-filters';
import { windowFiguresHelp } from '../model/event-hub-help';
import { toEventSearchParams } from '../model/event-url';
import { useEventHubEnv } from '../use-event-hub-env';
import { ToCodeTile } from './declared-to-code-stat';

/** Why a figure is partial: no period starts in the window at all (a day-grain plant on an 8 h window) or some are missing. */
export const NO_PERIOD_IN_WINDOW = 'No accounting period starts in this window; choose a whole production day or a longer window.';
export const PARTIAL_PERIODS = 'Only calculated periods are counted.';

type Report = AnalyticsResponse<DowntimeReportView>;

/** The one warning note under a partial figure (page 29 ruling 7), or none when the report covers every period of the window. */
function incompleteNote(report: Report | undefined): { lead: string; text: string } | null {
  if (!report || (report.coverage.ratio >= 1 && report.dataQuality.missingCount === 0)) return null;
  if (report.coverage.ratio === 0) return { lead: 'No accounting period starts in this window;', text: 'choose a whole production day or a longer window.' };
  return { lead: 'Total downtime is incomplete:', text: 'only calculated periods are counted.' };
}

/** "Provisional" (warning) or "Approved" (success), once, beside the card's title (page 29 ruling 6). */
function FigureStatus({ provisional }: { provisional: boolean }) {
  const tone = provisional ? 'warning' : 'success';
  return (
    <StatusBadge tone={tone} icon={toneIcon(tone)} data-testid="quick-stats-status">
      {provisional ? 'Provisional' : 'Approved'}
    </StatusBadge>
  );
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

/**
 * Page 29 rulings 5–8: the report card "Window figures" — Total downtime of the band's units and window from the server
 * (union seconds of the calculated periods starting in the window, plan 2.7; never summed from loaded rows) with its
 * Provisional / Approved badge, and the to-code count; each tile drills to its rows in the list below.
 */
export function WindowFiguresCard({ filters, declared = false }: { filters: EventFilterState; declared?: boolean }) {
  const query = useWindowDowntime(filters);
  const report = query.data;
  const note = incompleteNote(report);
  const state = dataStateOf(query);
  const stops = { search: `?${toEventSearchParams(windowStopsFilters(filters)).toString()}` };
  const help = windowFiguresHelp({ runs: report?.data.calculationRunIds.length ?? 0, provisional: report?.isProvisional ?? true, declared });
  return (
    <Section framed title="Window figures" titleAside={report ? <FigureStatus provisional={report.isProvisional} /> : undefined} help={help} attributes={{ 'data-testid': 'quick-stats' }}>
      <div className="space-y-3">
        <KpiTileRow>
          <KpiTile
            stacked
            spec={{ title: 'Total downtime' }}
            value={downtimeValue(report, state === 'loading')}
            testId="quick-stats-downtime"
            drill={{ to: stops, label: 'Stops', inPage: true, name: 'List the stops of this window' }}
          />
          <ToCodeTile filters={filters} declared={declared} />
        </KpiTileRow>
        {state !== 'loading' && state !== 'ready' && <DataState state={state} error={query.error} onRetry={() => void query.refetch()} />}
        {note && (
          <WarningNote lead={note.lead} testId="quick-stats-note">
            {note.text}
          </WarningNote>
        )}
      </div>
    </Section>
  );
}
