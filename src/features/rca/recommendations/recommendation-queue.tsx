import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { REEVALUATE_TRIGGER } from '@/api/v2/queries/rca-reevaluations';
import { usePagedQuery } from '@/api/v2/queries/use-paged-query';
import type { RcaRecommendationView } from '@/api/v2/types/rca';
import { Button } from '@/features/ux-kit/controls/button';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataTable, StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { capitalizedNoun, eventNoun } from '@/features/ux-kit/labels/event-labels';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { useCalendarPreference, type DigitSystem } from '@/lib/dates';
import { DismissRecommendation } from '../components/dismiss-recommendation';
import { recommendationDetail, recommendationText } from '../model/rca-labels';
import { useRcaFormat } from '../use-rca-format';
import { useUnitNames } from '../use-unit-names';
import { LINK_CLASS } from '@/features/ux-kit/link-class';

type Rec = RcaRecommendationView;

interface Context {
  unitName: (id: string | null) => string;
  shortDateTime: (value: string | null) => string;
  digits: DigitSystem | undefined;
  canWrite: boolean;
}

const MUTED = 'text-muted-foreground';

const caseHref = (rec: Rec, mode?: 'existing') => `/rca/new?eventId=${encodeURIComponent(rec.eventId)}${mode ? `&mode=${mode}` : ''}`;

/** Create, link or dismiss; a re-evaluate recommendation opens its closed investigation instead (writers only, ruling 17). */
function Decide({ rec }: { rec: Rec }) {
  if (rec.trigger === REEVALUATE_TRIGGER && rec.rcaId) {
    // D-T3: the investigation exists and is closed; an independent manager approver reopens it there
    return (
      <span className="flex flex-wrap items-center gap-1">
        <Button asChild size="sm" variant="outline" data-testid="recommendation-open-case">
          <Link to={`/rca/${encodeURIComponent(rec.rcaId)}#rca-workflow`}>Open investigation</Link>
        </Button>
        <DismissRecommendation recommendation={rec} />
      </span>
    );
  }
  return (
    <span className="flex flex-wrap items-center gap-1">
      <Button asChild size="sm" variant="outline" data-testid="recommendation-create-case">
        <Link to={caseHref(rec)}>Create investigation</Link>
      </Button>
      <Button asChild size="sm" variant="ghost" data-testid="recommendation-link-case">
        <Link to={caseHref(rec, 'existing')}>Link to existing</Link>
      </Button>
      <DismissRecommendation recommendation={rec} />
    </span>
  );
}

function EventLink({ rec, context }: { rec: Rec; context: Context }) {
  return (
    <Link className={LINK_CLASS} to={`/events/${encodeURIComponent(rec.eventId)}`} data-testid="recommendation-event">
      {capitalizedNoun(eventNoun(rec.event?.physicalType))} on {context.unitName(rec.unitId)}
    </Link>
  );
}

function Why({ rec, context }: { rec: Rec; context: Context }) {
  return (
    <span className="flex flex-col">
      <span>{recommendationText(rec)}</span>
      <span className={`text-xs ${MUTED}`}>{recommendationDetail(rec, context.digits)}</span>
    </span>
  );
}

const reasonOf = (rec: Rec) => rec.event?.reasonName ?? <span className={MUTED}>Not coded</span>;
const assetOf = (rec: Rec) => rec.event?.assetName ?? <span className={MUTED}>No asset</span>;
const startOf = (rec: Rec, context: Context) => (rec.event ? context.shortDateTime(rec.event.startTime) : '—');

const DECIDE: DataTableColumn<Rec> = { id: 'decide', header: <span className="sr-only">Decide</span>, headerLabel: 'Decide', cell: (rec) => <Decide rec={rec} /> };

function wideColumns(context: Context): DataTableColumn<Rec>[] {
  return [
    { id: 'event', header: 'Event', cell: (rec) => <EventLink rec={rec} context={context} /> },
    { id: 'reason', header: 'Reason', cell: reasonOf },
    { id: 'asset', header: 'Asset', cell: assetOf },
    { id: 'start', header: 'Start', cell: (rec) => startOf(rec, context), nowrap: true },
    { id: 'why', header: 'Why recommended', cell: (rec) => <Why rec={rec} context={context} /> },
    { id: 'fired', header: 'Recommended on', cell: (rec) => context.shortDateTime(rec.firedAt), nowrap: true },
    ...(context.canWrite ? [DECIDE] : []),
  ];
}

/** Below 640 px: the event and its start, reason and asset, why, when recommended, then the buttons (ruling 14). */
function stackedColumns(context: Context): DataTableColumn<Rec>[] {
  const cell = (rec: Rec) => (
    <StackedCell
      lines={[
        { parts: [<EventLink key="event" rec={rec} context={context} />, ...(rec.event ? [context.shortDateTime(rec.event.startTime)] : [])], tone: 'strong' },
        { parts: [<span key="reason">{reasonOf(rec)}</span>, <span key="asset">{assetOf(rec)}</span>], tone: 'muted' },
        { parts: [<Why key="why" rec={rec} context={context} />] },
        { parts: [`Recommended on ${context.shortDateTime(rec.firedAt)}`], tone: 'muted' },
      ]}
      action={context.canWrite ? <Decide rec={rec} /> : undefined}
    />
  );
  return [{ id: 'event', header: 'Event', cell }];
}

/**
 * F-1: the open RCA recommendations of the scope (`GET /v2/rca-recommendations?state=open`, keyset pages of 20, newest
 * first as the server orders them). A person creates or links an investigation, or dismisses the recommendation with a
 * reason. Reason, asset and start come from the event (`event`, null when unreadable).
 */
export function RecommendationQueue({ unitId }: { unitId?: string }) {
  const { canWriteRca } = useCapabilities();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const { unitName } = useUnitNames();
  const { shortDateTime } = useRcaFormat();
  const { digits } = useCalendarPreference();
  const query = useMemo(() => ({ state: 'open', ...(unitId ? { unitId } : {}) }), [unitId]);
  const paged = usePagedQuery<Rec>({ resource: 'rca-recommendations', path: '/rca-recommendations', query, key: { filters: query } });
  const columns = useMemo(() => {
    const context = { unitName, shortDateTime, digits, canWrite: canWriteRca };
    return wide ? wideColumns(context) : stackedColumns(context);
  }, [wide, unitName, shortDateTime, digits, canWriteRca]);
  return (
    <div data-testid="recommendation-queue">
      <DataTable
        caption="Open RCA recommendations"
        columns={columns}
        rows={paged.rows}
        getRowKey={(rec) => rec.id}
        pager={paged.pager}
        status={paged.status}
        empty={{ title: 'No open recommendations', text: 'No RCA trigger has fired on an event without an investigation.' }}
      />
    </div>
  );
}
