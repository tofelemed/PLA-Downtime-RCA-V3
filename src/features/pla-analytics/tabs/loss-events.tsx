import type { ReactNode } from 'react';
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
import { LossBreakdownFields } from '../components/loss-breakdown-fields';
import { ViewFields } from '../components/view-slots';
import { eventLossQuery, lossEventsQuery, type AnalyticsScope } from '../model/analytics-scope';
import { LOSS_EVENT_OEE_LABELS, LOSS_EVENT_TYPE_LABELS } from '../model/display';
import { eventLossesOf, type EventLoss } from '../model/event-losses';
import { linesWithoutEventQuery } from '../model/lines-without-event';
import { LinesWithoutEvent } from './lines-without-event';
import { LossEventStacked } from './loss-event-stacked';
import { ReasonText } from '../components/reason-text';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { LOSS_BREAKDOWN_EYEBROW } from '../model/display';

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

type EventCell = (e: ProductionEventView) => ReactNode;

/** Each figure of a loss event once, shared by the wide table and the stacked phone row (UI review 3.1). */
function cellsOf(env: EventHubEnv, losses: ReadonlyMap<string, EventLoss[]>, opts: ColumnOptions): Record<'start' | 'unit' | 'type' | 'reason' | 'duration' | 'quantity' | 'rca', EventCell> {
  const typeOf = (e: ProductionEventView) => labelOf(PHYSICAL_TYPE_LABELS, e.classification.physicalType);
  return {
    start: (e) => <time dateTime={e.startTime}>{formatShortDateTime(e.startTime, { timeZone: env.timezone, ...opts.pref }, opts.withYear)}</time>,
    unit: (e) => env.unitName(e.unitId),
    type: typeOf,
    // "Not coded" in the Event Hub's own look, as the Overview's latest loss events (page 29's warning badge)
    reason: (e) =>
      e.reasonCodeId ? (
        <ReasonText label={env.reasonName(e.reasonCodeId)} />
      ) : (
        <StatusBadge tone="warning" icon={toneIcon('warning')}>
          Not coded
        </StatusBadge>
      ),
    duration: durationCell,
    quantity: (e) => <AttributedLoss losses={losses.get(e.id)} />,
    // a flat link in each row: the outlined button outweighed the figures (UI review 3.4)
    rca: (e) => (
      <span className="flex flex-wrap items-center gap-1">
        <EventRcaChip rcaState={e.states.rca} caseId={e.rcaId} />
        {!e.rcaId && <StartRcaLink flat context={{ eventId: e.id }} label={`Start investigation for the ${typeOf(e).toLowerCase()} on ${env.unitName(e.unitId)}`} />}
      </span>
    ),
  };
}

function columnsOf(env: EventHubEnv, losses: ReadonlyMap<string, EventLoss[]>, opts: ColumnOptions): Array<DataTableColumn<ProductionEventView>> {
  const cell = cellsOf(env, losses, opts);
  return [
    { id: 'start', header: 'Start', nowrap: true, cell: cell.start },
    ...(opts.oneUnit ? [] : [{ id: 'unit', header: 'Unit', cell: cell.unit }]),
    ...(opts.oneType ? [] : [{ id: 'type', header: 'Type', cell: cell.type }]),
    { id: 'reason', header: 'Reason', cell: cell.reason },
    { id: 'duration', header: 'Duration', align: 'right', nowrap: true, cell: cell.duration },
    { id: 'quantity', header: 'Lost quantity (attributed)', align: 'right', nowrap: true, cell: cell.quantity },
    { id: 'rca', header: 'RCA', cell: cell.rca },
  ];
}

/** Below 640 px one column: each event as two lines, nothing left out (UI review 3.1). */
function stackedColumnsOf(env: EventHubEnv, losses: ReadonlyMap<string, EventLoss[]>, opts: ColumnOptions): Array<DataTableColumn<ProductionEventView>> {
  const cell = cellsOf(env, losses, opts);
  const first = (e: ProductionEventView) => [cell.start(e), ...(opts.oneUnit ? [] : [cell.unit(e)]), ...(opts.oneType ? [] : [cell.type(e)]), cell.duration(e)];
  // without its column heading a bare "—" says nothing, so a row with no attributed loss leaves the quantity out
  const second = (e: ProductionEventView) => [cell.reason(e), ...(losses.get(e.id)?.length ? [cell.quantity(e)] : [])];
  return [{ id: 'event', header: 'Loss event', cell: (e) => <LossEventStacked first={first(e)} second={second(e)} action={cell.rca(e)} /> }];
}

/** The "?" (owner P01 D4): the one rule behind the Lost quantity column. */
const EVENTS_HELP: CardHelpContent = {
  eyebrow: LOSS_BREAKDOWN_EYEBROW,
  title: 'About loss events',
  sections: [{ heading: 'Lost quantity (attributed)', text: 'What the periods’ loss lines attribute to the event: the approved revision, else the draft.' }],
};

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
export function LossEvents({ scope, onChange }: LossEventsProps) {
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
  const wide = useMediaQuery('(min-width: 640px)', true);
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
      <ViewFields>
        <LossBreakdownFields breakdown="loss-events" scope={scope} onChange={onChange} />
      </ViewFields>
      <ReportCard title="Loss events" testId="loss-events-card" titleHidden splitHead help={EVENTS_HELP} provisional={losses.data?.isProvisional === true}>
        <DataTable
          caption="Loss events of this scope"
          columns={(wide ? columnsOf : stackedColumnsOf)(env, eventLossesOf(losses.data?.data), columnOptions)}
          rows={events.rows}
          getRowKey={(e) => e.id}
          pager={events.pager}
          status={events.status}
          empty={{ text: emptyText(scope, eventless) }}
          onRowClick={(e) => navigate(`/events/${e.id}`, { state: { listSearch: `${location.pathname}${location.search}` } })}
          rowLabel={(e) => `${labelOf(PHYSICAL_TYPE_LABELS, e.classification.physicalType)} on ${env.unitName(e.unitId)}`}
          density="compact"
          stickyFirstColumn={wide}
        />
      </ReportCard>
      <LinesWithoutEvent scope={scope} />
    </div>
  );
}
