import { useShiftHandover } from '@/api/v2/queries/shift-handover';
import type { AnalyticsResponse } from '@/api/v2/types/envelopes';
import type { ShiftHandoverView } from '@/api/v2/types/ops-reports';
import { withAnalysisContext } from '@/features/analysis-navigation/analysis-context';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { ReportCard } from '@/features/pla-analytics/components/report-card';
import type { AnalyticsScope } from '@/features/pla-analytics/model/analytics-scope';
import { CardLink } from '@/features/pla-analytics/dashboard/card-link';
import { ruleHelpOf } from '@/features/pla-analytics/reports/report-help';
import { useHandoverChoice } from '@/features/pla-analytics/reports/use-report-own-params';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { EventStatusRows } from '../daily/event-status-rows';
import { ProductionRows } from '../daily/production-rows';
import { OPS_REPORT_HELP } from '../model/ops-report-help';
import { HandoverEventsTable } from './handover-events-table';
import { ShiftNotesCard } from './shift-notes-card';
import { ReportExportBar } from '../components/report-export-bar';

/** The Event Hub over the shift window and its units: every event of the shift, beyond the 100 listed here. */
function eventHubLink(data: ShiftHandoverView): string {
  const unitIds = data.instances.map((instance) => instance.unitId);
  return withAnalysisContext('/events', { from: data.from ?? undefined, to: data.to ?? undefined, unitIds });
}

/** The shift's events and how far they are coded; one "No events in this shift." when it has none (UI review 40.1). */
function HandoverEvents({ data, timeZone }: { data: ShiftHandoverView; timeZone: string }) {
  if (data.eventStatus.length === 0 && data.events.length === 0) return <DataState state="empty" detail="No events in this shift." />;
  return (
    <>
      {data.eventStatus.length > 0 && <EventStatusRows rows={data.eventStatus} />}
      <HandoverEventsTable events={data.events} timeZone={timeZone} />
    </>
  );
}

/**
 * The shift's output, events and notes; the output is the shown runs' (one marker when they are provisional). The band
 * names the date and the shift, so no window line repeats it (owner P01); a cut event list is the events card's "!".
 */
function HandoverBody({ response, timeZone }: { response: AnalyticsResponse<ShiftHandoverView>; timeZone: string }) {
  const data = response.data;
  if (!data.from || !data.to) return <DataState state="empty" detail="None of these units has this shift on this date." />;
  const truncated = data.eventsTruncated ? <WarnGlyph text="Showing the first 100 events of the shift; the Event Hub lists all of them." testId="handover-truncated" /> : undefined;
  return (
    <div className="space-y-4">
      <ReportCard title="Production by product" testId="handover-production" provisional={response.isProvisional} help={ruleHelpOf(OPS_REPORT_HELP.production)}>
        <ProductionRows rows={data.production} caption="Production by product" emptyText="No production recorded in this shift." />
      </ReportCard>
      <ReportCard title="Events of the shift" testId="handover-events" titleAside={truncated} actions={<CardLink to={eventHubLink(data)} label="Event Hub" testId="handover-event-hub" />}>
        <HandoverEvents data={data} timeZone={timeZone} />
      </ReportCard>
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
