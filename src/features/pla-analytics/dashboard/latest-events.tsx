import { useNavigate } from 'react-router-dom';
import { useProductionEvents } from '@/api/v2/queries/production-events';
import type { ProductionEventView } from '@/api/v2/types/events';
import { DataTable, StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { DurationText } from '@/features/ux-kit/duration-text';
import { labelOf, PHYSICAL_TYPE_LABELS } from '@/features/ux-kit/labels';
import { PHYSICAL_STATE_LABELS } from '@/features/ux-kit/labels/event-labels';
import { Section } from '@/features/ux-kit/page-layout';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { useEventHubEnv, type EventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { formatShortDateTime, useCalendarPreference, type CalendarPreference } from '@/lib/dates';
import { lossEventsQuery, type AnalyticsScope } from '../model/analytics-scope';
import { windowCrossesYear } from '../model/reconciliation-card';
import { CardLink } from './card-link';
import { latestEventsHelp } from './dashboard-help';
import { eventsHref } from './dashboard-links';

const LATEST = 5;

interface CellContext {
  env: EventHubEnv;
  pref: CalendarPreference;
  withYear: boolean;
}

const startText = (e: ProductionEventView, { env, pref, withYear }: CellContext) => formatShortDateTime(e.startTime, { timeZone: env.timezone, ...pref }, withYear);
const typeText = (e: ProductionEventView) => labelOf(PHYSICAL_TYPE_LABELS, e.classification.physicalType);
const durationOf = (e: ProductionEventView) => (e.durationSeconds === null ? PHYSICAL_STATE_LABELS.open : <DurationText seconds={e.durationSeconds} />);

/** The reason, or "Not coded" in the Event Hub's own look (page 29's warning badge). */
function Reason({ event, env }: { event: ProductionEventView; env: EventHubEnv }) {
  if (event.reasonCodeId) return <>{env.reasonName(event.reasonCodeId)}</>;
  return (
    <StatusBadge tone="warning" icon={toneIcon('warning')}>
      Not coded
    </StatusBadge>
  );
}

function wideColumns(context: CellContext): Array<DataTableColumn<ProductionEventView>> {
  return [
    { id: 'start', header: 'Start', nowrap: true, cell: (e) => startText(e, context) },
    { id: 'unit', header: 'Unit', cell: (e) => context.env.unitName(e.unitId) },
    { id: 'type', header: 'Type', cell: typeText },
    { id: 'reason', header: 'Reason', cell: (e) => <Reason event={e} env={context.env} /> },
    { id: 'duration', header: 'Duration', align: 'right', nowrap: true, cell: durationOf },
  ];
}

/** Below 640 px one stacked column (page 39 ruling 16): start and duration, unit and type, then the reason. */
function stackedColumns(context: CellContext): Array<DataTableColumn<ProductionEventView>> {
  return [
    {
      id: 'event',
      header: 'Event',
      cell: (e) => (
        <StackedCell
          testId="latest-event-stacked"
          lines={[
            { parts: [startText(e, context), <span key="duration">{durationOf(e)}</span>], tone: 'strong', keepWhole: true },
            { parts: [context.env.unitName(e.unitId), typeText(e)], tone: 'muted' },
            { parts: [<Reason key="reason" event={e} env={context.env} />] },
          ]}
        />
      ),
    },
  ];
}

/**
 * The latest stops, slowdowns, quality losses and production loss events of the window: the newest five on the scope's
 * units (the same query as Losses → Events), each opening its event page; the full list is in the Event Hub.
 */
export function LatestEvents({ scope }: { scope: AnalyticsScope }) {
  const env = useEventHubEnv();
  const pref = useCalendarPreference();
  const navigate = useNavigate();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const query = useProductionEvents({ ...lossEventsQuery(scope), limit: LATEST }, env.timezone);
  const rows = query.data?.pages[0]?.items ?? [];
  const context = { env, pref, withYear: windowCrossesYear(scope) };
  const link = <CardLink to={eventsHref(scope)} label="Event Hub" testId="dashboard-events-link" />;
  return (
    <Section framed title="Latest loss events" actions={link} help={latestEventsHelp()} className="overflow-x-clip">
      <div data-testid="dashboard-latest-events" className="min-w-0 max-w-full overflow-x-auto">
        <DataTable
          caption="Latest loss events"
          columns={wide ? wideColumns(context) : stackedColumns(context)}
          rows={rows}
          getRowKey={(e) => e.id}
          pager="none"
          status={{ isLoading: dataStateOf(query) === 'loading', isError: query.isError, error: query.error, onRetry: () => void query.refetch() }}
          empty={{ text: 'No loss events in this window.' }}
          onRowClick={(e) => navigate(`/events/${e.id}`)}
          rowLabel={(e) => `${typeText(e)} on ${env.unitName(e.unitId)}`}
          density="compact"
        />
      </div>
    </Section>
  );
}
