import { useLocation, useNavigate } from 'react-router-dom';
import { useEventLosses, useLinesWithoutEvent } from '@/api/v2/queries/pla-analytics';
import { usePagedQuery } from '@/api/v2/queries/use-paged-query';
import type { QueryParams } from '@/api/v2/request-url';
import type { ProductionEventView } from '@/api/v2/types/events';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { DurationText } from '@/features/ux-kit/duration-text';
import { labelOf, PHYSICAL_TYPE_LABELS } from '@/features/ux-kit/labels';
import { formatShortDateTime, useCalendarPreference, type CalendarPreference } from '@/lib/dates';
import { Quantity } from '@/features/ux-kit/quantity';
import { useEventHubEnv, type EventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { EventRcaChip } from '@/features/rca/components/event-rca-chip';
import { StartRcaLink } from '@/features/rca/components/start-rca-link';
import { ReportCard } from '../components/report-card';
import { eventLossQuery, lossEventsQuery, type AnalyticsScope } from '../model/analytics-scope';
import { LOSS_EVENT_OEE_LABELS, LOSS_EVENT_TYPE_LABELS } from '../model/display';
import { eventLossesOf, type EventLoss } from '../model/event-losses';
import { linesWithoutEventQuery } from '../model/lines-without-event';
import { LinesWithoutEvent } from './lines-without-event';

function AttributedLoss({ losses }: { losses: readonly EventLoss[] | undefined }) {
  if (!losses?.length) return <span title="No loss line of the shown periods is attributed to this event">—</span>;
  return (
    <span data-testid="event-attributed-loss">
      {losses.map((loss, i) => (
        <span key={loss.uom ?? '-'}>
          {i > 0 && ' · '}
          <Quantity value={loss.amount} uom={loss.uom} />
        </span>
      ))}
    </span>
  );
}

/** Columns the band has already fixed are left out (owner page rules, D8): one unit in scope, one event type picked. */
interface ColumnOptions {
  oneUnit: boolean;
  oneType: boolean;
  /** the window crosses a new year: dates carry the year */
  withYear: boolean;
  pref: CalendarPreference;
}

function durationCell(e: ProductionEventView) {
  if (e.durationSeconds !== null) return <DurationText seconds={e.durationSeconds} />;
  return (
    <>
      Ongoing <DurationText seconds={e.elapsedSeconds} />
    </>
  );
}

function columnsOf(env: EventHubEnv, losses: ReadonlyMap<string, EventLoss[]>, opts: ColumnOptions): Array<DataTableColumn<ProductionEventView>> {
  const start: DataTableColumn<ProductionEventView> = {
    id: 'start',
    header: 'Start',
    nowrap: true,
    cell: (e) => <time dateTime={e.startTime}>{formatShortDateTime(e.startTime, { timeZone: env.timezone, ...opts.pref }, opts.withYear)}</time>,
  };
  return [
    start,
    ...(opts.oneUnit ? [] : [{ id: 'unit', header: 'Unit', cell: (e: ProductionEventView) => env.unitName(e.unitId) }]),
    ...(opts.oneType ? [] : [{ id: 'type', header: 'Type', cell: (e: ProductionEventView) => labelOf(PHYSICAL_TYPE_LABELS, e.classification.physicalType) }]),
    { id: 'reason', header: 'Reason', cell: (e) => (e.reasonCodeId ? env.reasonName(e.reasonCodeId) : 'Not coded') },
    { id: 'duration', header: 'Duration', align: 'right', nowrap: true, cell: durationCell },
    { id: 'quantity', header: 'Lost quantity (attributed)', align: 'right', nowrap: true, cell: (e) => <AttributedLoss losses={losses.get(e.id)} /> },
    {
      id: 'rca',
      header: 'RCA',
      cell: (e) => (
        <span className="flex flex-wrap items-center gap-1">
          <EventRcaChip rcaState={e.states.rca} caseId={e.rcaId} />
          {!e.rcaId && <StartRcaLink context={{ eventId: e.id }} label={`Start investigation for the ${labelOf(PHYSICAL_TYPE_LABELS, e.classification.physicalType).toLowerCase()} on ${env.unitName(e.unitId)}`} />}
        </span>
      ),
    },
  ];
}

const EVENTS_INFO = "Stops, slowdowns, quality losses and declared production losses of these units overlapping the window, newest first. Lost quantity is what the periods' loss lines attribute to the event (approved, else the draft).";

/** The empty list names what the band narrowed it to, so a type-and-component pair with no events reads as such. */
function emptyText(scope: AnalyticsScope, eventless: number): string {
  const narrowed = [scope.eventType !== 'all' ? LOSS_EVENT_TYPE_LABELS[scope.eventType].toLowerCase() : null, scope.eventOee !== 'all' ? `booked as ${LOSS_EVENT_OEE_LABELS[scope.eventOee].toLowerCase()} loss` : null].filter(Boolean).join(', ');
  const what = narrowed ? `No loss events (${narrowed}) in this window` : 'No loss events in this window';
  return eventless > 0 ? `${what}: the loss is in the loss lines with no event below.` : `${what}.`;
}

export interface LossEventsProps {
  scope: AnalyticsScope;
  onChange: (patch: Partial<AnalyticsScope>) => void;
}

/**
 * The loss events behind the figures (the v1 "loss event drill-down"): stops, slowdowns and quality losses
 * of the scope's units overlapping the window, newest first, 20 per page from the server keyset list.
 * Lost quantity is the loss attributed to the event by the periods' loss lines (approved, else the draft),
 * the same lines as the loss tree. A row opens the event's page in the Event Hub.
 */
export function LossEvents({ scope }: LossEventsProps) {
  const env = useEventHubEnv();
  const pref = useCalendarPreference();
  const columnOptions = {
    oneUnit: scope.unitIds.length === 1 || env.units.length === 1,
    oneType: scope.eventType !== 'all',
    withYear: new Date(scope.from).getUTCFullYear() !== new Date(scope.to).getUTCFullYear(),
    pref,
  };
  const navigate = useNavigate();
  const location = useLocation();
  const { from, to, unitIds, ...filters } = lossEventsQuery(scope);
  const losses = useEventLosses(eventLossQuery(scope), env.timezone);
  const eventless = useLinesWithoutEvent(linesWithoutEventQuery(scope), env.timezone).data?.data.total ?? 0;
  const events = usePagedQuery<ProductionEventView>({
    resource: 'production-events',
    path: '/production-events',
    query: lossEventsQuery(scope) as QueryParams,
    key: { scope: { unitIds }, window: { from, to }, filters },
  });
  return (
    <div className="space-y-4" data-testid="loss-events">
      <ReportCard title="Loss events" testId="loss-events-card" titleHidden help={{ sections: [{ heading: 'What it shows', text: EVENTS_INFO }] }} provisional={losses.data?.isProvisional === true}>
        <DataTable
          caption="Loss events of this scope"
          columns={columnsOf(env, eventLossesOf(losses.data?.data), columnOptions)}
          rows={events.rows}
          getRowKey={(e) => e.id}
          pager={events.pager}
          status={events.status}
          empty={{ text: emptyText(scope, eventless) }}
          onRowClick={(e) => navigate(`/events/${e.id}`, { state: { listSearch: `${location.pathname}${location.search}` } })}
          rowLabel={(e) => `${labelOf(PHYSICAL_TYPE_LABELS, e.classification.physicalType)} on ${env.unitName(e.unitId)}`}
          density="compact"
          stickyFirstColumn
        />
      </ReportCard>
      <LinesWithoutEvent scope={scope} />
    </div>
  );
}
