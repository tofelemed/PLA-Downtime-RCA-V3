import { useMemo, type ReactNode, type SyntheticEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { REEVALUATE_TRIGGER } from '@/api/v2/queries/rca-reevaluations';
import { usePagedQuery } from '@/api/v2/queries/use-paged-query';
import type { RcaRecommendationView } from '@/api/v2/types/rca';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { Button } from '@/features/ux-kit/controls/button';
import { DataTable, StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { capitalizedNoun, eventNoun } from '@/features/ux-kit/labels/event-labels';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { LINK_CLASS } from '@/features/ux-kit/link-class';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { useCalendarPreference, type DigitSystem } from '@/lib/dates';
import { DismissRecommendation } from '../components/dismiss-recommendation';
import { recommendationDetail } from '../model/rca-labels';
import { durationLabel, TRIGGER_LABELS } from '../model/trigger-detail';
import { useRcaFormat } from '../use-rca-format';
import { useUnitNames } from '../use-unit-names';

type Rec = RcaRecommendationView;

interface Context {
  unitName: (id: string | null) => string;
  shortDateTime: (value: string | null) => string;
  digits: DigitSystem | undefined;
  canWrite: boolean;
}

const MUTED = 'text-muted-foreground';
const NONE = <span className={MUTED}>—</span>;

const caseHref = (rec: Rec, mode?: 'existing') => `/rca/new?eventId=${encodeURIComponent(rec.eventId)}${mode ? `&mode=${mode}` : ''}`;
const eventHref = (rec: Rec) => `/events/${encodeURIComponent(rec.eventId)}`;

/**
 * The row's buttons, in the row size and grey (owner P03 D15). The dismiss dialog renders in a portal whose events still
 * bubble through this cell in React, so they stop here and never open the row's event.
 */
function DecideCell({ children }: { children: ReactNode }) {
  const stop = (event: SyntheticEvent) => event.stopPropagation();
  return (
    <span className="flex flex-wrap items-center justify-end gap-1" onClick={stop} onKeyDown={stop}>
      {children}
    </span>
  );
}

/** Create, link or dismiss; a re-evaluate recommendation opens its closed investigation instead. */
function Decide({ rec }: { rec: Rec }) {
  if (rec.trigger === REEVALUATE_TRIGGER && rec.rcaId) {
    // D-T3: the investigation exists and is closed; an independent manager approver reopens it there
    return (
      <DecideCell>
        <Button asChild variant="secondary" data-testid="recommendation-open-case">
          <Link to={`/rca/${encodeURIComponent(rec.rcaId)}#rca-workflow`}>Open investigation</Link>
        </Button>
        <DismissRecommendation recommendation={rec} />
      </DecideCell>
    );
  }
  return (
    <DecideCell>
      <Button asChild variant="secondary" data-testid="recommendation-create-case">
        <Link to={caseHref(rec)}>Create investigation</Link>
      </Button>
      <Button asChild variant="secondary" data-testid="recommendation-link-case">
        <Link to={caseHref(rec, 'existing')}>Link to existing</Link>
      </Button>
      <DismissRecommendation recommendation={rec} />
    </DecideCell>
  );
}

/** "Stop on HDPE Extruder 1": the event's kind and unit, the keyboard path to the event the row opens. */
function EventLink({ rec, context }: { rec: Rec; context: Context }) {
  return (
    <Link className={LINK_CLASS} to={eventHref(rec)} data-testid="recommendation-event">
      {capitalizedNoun(eventNoun(rec.event?.physicalType))} on {context.unitName(rec.unitId)}
    </Link>
  );
}

/** What fired, in words; "Provisional" while the event is still open (the recommendation may change). */
function TriggerCell({ rec }: { rec: Rec }) {
  const what = rec.trigger === 'duration' ? durationLabel(rec.detail) : (TRIGGER_LABELS[rec.trigger] ?? 'RCA trigger');
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {what}
      {rec.provisional && <StatusBadge tone="neutral" title="The event is still open">Provisional</StatusBadge>}
    </span>
  );
}

const figureOf = (rec: Rec, context: Context) => recommendationDetail(rec, context.digits) || NONE;
const policyOf = (rec: Rec) => (rec.source.kind === 'rule' ? `Rule v${rec.source.version}` : `v${rec.source.version}`);
const reasonOf = (rec: Rec) => rec.event?.reasonName ?? <span className={MUTED}>Not coded</span>;
const assetOf = (rec: Rec) => rec.event?.assetName ?? NONE;
const startOf = (rec: Rec, context: Context) => (rec.event ? context.shortDateTime(rec.event.startTime) : NONE);

const DECIDE: DataTableColumn<Rec> = { id: 'decide', header: <span className="sr-only">Decide</span>, headerLabel: 'Decide', cell: (rec) => <Decide rec={rec} />, align: 'right' };

/** One value per cell (owner P03 D15): Why recommended is Trigger · Figure · Policy. */
function wideColumns(context: Context): DataTableColumn<Rec>[] {
  return [
    { id: 'event', header: 'Event', cell: (rec) => <EventLink rec={rec} context={context} /> },
    { id: 'reason', header: 'Reason', cell: reasonOf },
    { id: 'asset', header: 'Asset', cell: assetOf },
    { id: 'start', header: 'Start', cell: (rec) => startOf(rec, context), nowrap: true },
    { id: 'trigger', header: 'Trigger', cell: (rec) => <TriggerCell rec={rec} /> },
    { id: 'figure', header: 'Figure', cell: (rec) => figureOf(rec, context) },
    { id: 'policy', header: 'Policy', cell: policyOf, nowrap: true },
    { id: 'fired', header: 'Recommended on', cell: (rec) => context.shortDateTime(rec.firedAt), nowrap: true },
    ...(context.canWrite ? [DECIDE] : []),
  ];
}

/** Below 640 px: the event and its start, reason and asset, trigger and figure, policy and when, then the buttons. */
function stackedColumns(context: Context): DataTableColumn<Rec>[] {
  const cell = (rec: Rec) => (
    <StackedCell
      lines={[
        { parts: [<EventLink key="event" rec={rec} context={context} />, ...(rec.event ? [context.shortDateTime(rec.event.startTime)] : [])], tone: 'strong' },
        { parts: [<span key="reason">{reasonOf(rec)}</span>, <span key="asset">{assetOf(rec)}</span>], tone: 'muted' },
        { parts: [<TriggerCell key="trigger" rec={rec} />, <span key="figure">{figureOf(rec, context)}</span>] },
        { parts: [`Policy ${policyOf(rec)}`, `Recommended on ${context.shortDateTime(rec.firedAt)}`], tone: 'muted' },
      ]}
      action={context.canWrite ? <Decide rec={rec} /> : undefined}
    />
  );
  return [{ id: 'event', header: 'Event', cell }];
}

export interface RecommendationQueueProps {
  unitId?: string;
  /** one trigger kind (`duration`, `repeat` …; owner P03 D15) */
  trigger?: string;
}

/**
 * F-1: the open RCA recommendations of the scope (`GET /v2/rca-recommendations?state=open`, keyset pages of 20, newest
 * first as the server orders them); the whole row opens the event. A person creates or links an investigation, or
 * dismisses the recommendation with a reason. Reason, asset and start come from the event (`event`, null when unreadable).
 */
export function RecommendationQueue({ unitId, trigger }: RecommendationQueueProps) {
  const { canWriteRca } = useCapabilities();
  const navigate = useNavigate();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const { unitName } = useUnitNames();
  const { shortDateTime } = useRcaFormat();
  const { digits } = useCalendarPreference();
  const query = useMemo(() => ({ state: 'open', ...(unitId ? { unitId } : {}), ...(trigger ? { trigger } : {}) }), [unitId, trigger]);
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
        onRowClick={(rec) => navigate(eventHref(rec))}
        rowsHaveLink
        rowLabel={() => 'Open the event of this recommendation'}
      />
    </div>
  );
}
