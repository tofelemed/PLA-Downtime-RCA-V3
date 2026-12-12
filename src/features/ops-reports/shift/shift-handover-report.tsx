import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useShiftHandover } from '@/api/v2/queries/shift-handover';
import type { AnalyticsResponse } from '@/api/v2/types/envelopes';
import type { ShiftHandoverView } from '@/api/v2/types/ops-reports';
import { withAnalysisContext } from '@/features/analysis-navigation/analysis-context';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { ReportCard } from '@/features/pla-analytics/components/report-card';
import type { AnalyticsScope } from '@/features/pla-analytics/model/analytics-scope';
import { cardHelpOf, type ReportHelpEntry } from '@/features/pla-analytics/reports/report-help';
import { useHandoverChoice } from '@/features/pla-analytics/reports/use-report-own-params';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { formatTime, useCalendarPreference } from '@/lib/dates';
import { EventStatusRows } from '../daily/event-status-rows';
import { ProductionRows } from '../daily/production-rows';
import { OPS_REPORT_HELP } from '../model/ops-report-help';
import { HandoverEventsTable } from './handover-events-table';
import { ShiftNotesCard } from './shift-notes-card';
import { ReportExportBar } from '../components/report-export-bar';
import { LINK_CLASS } from '@/features/ux-kit/link-class';

function Section({ title, testId, help, provisional, children }: { title: string; testId: string; help: ReportHelpEntry; provisional?: boolean; children: ReactNode }) {
  return (
    <ReportCard title={title} testId={testId} provisional={provisional} help={cardHelpOf(help)}>
      {children}
    </ReportCard>
  );
}

/** The truncation note with the way to every event of the shift: the Event Hub over the shift window and its units. */
function TruncatedNote({ data }: { data: ShiftHandoverView }) {
  const unitIds = data.instances.map((instance) => instance.unitId);
  const to = withAnalysisContext('/events', { from: data.from ?? undefined, to: data.to ?? undefined, unitIds });
  return (
    <p className="text-xs text-muted-foreground">
      The first 100 events of the shift;{' '}
      <Link to={to} className={LINK_CLASS}>
        Event Hub
        <ExitGlyph />
      </Link>{' '}
      lists all of them.
    </p>
  );
}

/** The shift's events and how far they are coded; one "No events in this shift." when it has none (UI review 40.1). */
function HandoverEvents({ data, timeZone }: { data: ShiftHandoverView; timeZone: string }) {
  if (data.eventStatus.length === 0 && data.events.length === 0) return <DataState state="empty" detail="No events in this shift." />;
  return (
    <>
      {data.eventStatus.length > 0 && <EventStatusRows rows={data.eventStatus} />}
      <HandoverEventsTable events={data.events} timeZone={timeZone} />
      {data.eventsTruncated && <TruncatedNote data={data} />}
    </>
  );
}

/** The shift's output, events and notes; the output is the shown runs' (one marker when they are provisional). */
function HandoverBody({ response, timeZone }: { response: AnalyticsResponse<ShiftHandoverView>; timeZone: string }) {
  const pref = useCalendarPreference();
  const data = response.data;
  if (!data.from || !data.to) return <DataState state="empty" detail="None of these units has this shift on this date." />;
  const crews = [...new Set(data.instances.flatMap((i) => (i.crewName ? [i.crewName] : [])))];
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground" data-testid="handover-window">
        {formatTime(data.from, { timeZone, ...pref })} – {formatTime(data.to, { timeZone, ...pref })}
        {crews.length > 0 && ` · ${crews.join(', ')}`}
      </p>
      <Section title="Production by product" testId="handover-production" help={OPS_REPORT_HELP.handoverProduction} provisional={response.isProvisional}>
        <ProductionRows rows={data.production} caption="Production by product" emptyText="No production recorded in this shift." />
      </Section>
      <Section title="Events of the shift" testId="handover-events" help={OPS_REPORT_HELP.handoverEvents}>
        <HandoverEvents data={data} timeZone={timeZone} />
      </Section>
      <ShiftNotesCard localDate={data.localDate} shiftName={data.shiftName} instances={data.instances} notes={data.notes} timeZone={timeZone} />
    </div>
  );
}

/**
 * Shift handover report (R2, operators and shift supervisors): one shift of the chosen units — its output
 * per product, its loss events and how far they are coded, and the notes for the next shift. The plant date and the
 * shift are the band's (`?date=`, `?shift=`, page 40 ruling 4).
 */
export function ShiftHandoverReport({ scope, dayStart }: { scope: AnalyticsScope; dayStart: string }) {
  const env = useEventHubEnv();
  const { localDate, shiftName } = useHandoverChoice(scope, dayStart);
  const ready = Boolean(localDate && shiftName);
  const unitIds = scope.unitIds.length > 0 ? [...scope.unitIds].sort() : undefined;
  const query = useShiftHandover(ready ? { localDate, shiftName, unitIds } : null);
  return (
    <div className="space-y-4" data-testid="shift-handover">
      <ReportExportBar kind="shift" query={ready ? { localDate, shiftName, unitIds } : null} formats={['pdf']} timezone={env.timezone} />
      {ready ? (
        <DataState state={dataStateOf(query)} error={query.error} onRetry={() => void query.refetch()}>
          {query.data && <HandoverBody response={query.data} timeZone={env.timezone} />}
        </DataState>
      ) : (
        <DataState state="empty" detail="Choose a plant date and a shift." />
      )}
    </div>
  );
}
