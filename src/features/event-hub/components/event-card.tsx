import type { ReactNode } from 'react';
import type { ProductionEventView } from '@/api/v2/types/events';
import { eventDescriptionText, labelOf, OEE_COMPONENT_LABELS, SCHEDULE_CLASS_LABELS, SOURCE_KIND_LABELS } from '@/features/ux-kit/labels';
import { EVENT_TYPE_LABELS, FAILURE_SEVERITY_LABELS, SEVERITY_LABELS } from '@/features/ux-kit/labels/event-hub-labels';
import { Section } from '@/features/ux-kit/page-layout';
import { eventHelp } from '../model/event-detail-help';
import { hasSplit } from '../model/reason-split';
import { eventSourceText, joinWord, ownedFieldWords } from '../model/source-ownership';
import { useEventHubEnv } from '../use-event-hub-env';
import { DeclaredSummary } from './declared-summary';
import { EventCommands, EventRetract } from './event-detail-actions';
import { ReasonWeightsText } from './reason-weights-text';

/** A production loss event has no OEE component of its own: each reason on its loss lines carries one. */
const PER_REASON_OEE = 'Per reason (on the loss lines)';

/** Unit of a declared split's tonnes: the event's quantity unit, else the declared figures' unit. */
const splitUomOf = (event: ProductionEventView) => event.quantityUom ?? event.declaredFigures?.uom ?? null;

const Muted = ({ children }: { children: ReactNode }) => <span className="text-muted-foreground">{children}</span>;

function Row({ term, children, testId }: { term: string; children: ReactNode; testId?: string }) {
  return (
    <>
      <dt className="text-muted-foreground">{term}</dt>
      <dd data-testid={testId}>{children}</dd>
    </>
  );
}

/** An absent value in words (page 30 ruling 12), never a bare "—". */
function valueOr(labels: Readonly<Record<string, string>>, value: string | null | undefined, absent: string): ReactNode {
  return value ? labelOf(labels, value) : <Muted>{absent}</Muted>;
}

/** The reason (split weights as today), or "Not coded" (muted). */
function ReasonFact({ event }: { event: ProductionEventView }) {
  const env = useEventHubEnv();
  if (hasSplit(event.reasonWeights)) return <ReasonWeightsText weights={event.reasonWeights} uom={splitUomOf(event)} />;
  return event.reasonCodeId ? <>{env.reasonName(event.reasonCodeId)}</> : <Muted>Not coded</Muted>;
}

/** "State engine · Derived · start, end and asset come from it" (ruling 11); each owned word keeps its test id. */
function SourceFact({ event }: { event: ProductionEventView }) {
  const words = ownedFieldWords(event);
  return (
    <>
      {eventSourceText(event, labelOf(SOURCE_KIND_LABELS, event.sourceKind))}
      {words.length > 0 && (
        <>
          {' · '}
          {words.map((entry, i) => (
            <span key={entry.field}>
              {joinWord(i, words.length)}
              <span data-testid={`from-source-${entry.field}`}>{entry.word}</span>
            </span>
          ))}
          {words.length === 1 ? ' comes from it' : ' come from it'}
        </>
      )}
    </>
  );
}

function ClassificationFacts({ event }: { event: ProductionEventView }) {
  const { classification: c } = event;
  return (
    <>
      <Row term="Reason" testId="detail-reason"><ReasonFact event={event} /></Row>
      <Row term="Schedule class">{labelOf(SCHEDULE_CLASS_LABELS, c.scheduleClass)}</Row>
      <Row term="OEE component" testId="detail-oee-component">{c.physicalType === 'production_loss' ? PER_REASON_OEE : labelOf(OEE_COMPONENT_LABELS, c.oeeComponent)}</Row>
      <Row term="Event family">{valueOr(EVENT_TYPE_LABELS, event.eventType, 'Not set')}</Row>
      <Row term="Event severity" testId="event-severity">{valueOr(SEVERITY_LABELS, event.severity, 'Not set')}</Row>
      {c.physicalType === 'downtime' && (
        <Row term="Failure severity" testId="failure-severity">{valueOr(FAILURE_SEVERITY_LABELS, event.failure?.severity ?? null, 'Not recorded')}</Row>
      )}
    </>
  );
}

/**
 * Page 30 rulings 10–15: the report card "Event" — the facts the band does not hold (reason, classification, family,
 * severities, the declared loss of a production loss day, source with what it owns, description, coding note), the
 * commands or the read-only reason in the head, and "Retract this stop" apart at the foot.
 */
export function EventCard({ event }: { event: ProductionEventView }) {
  return (
    <Section framed title="Event" actions={<EventCommands event={event} />} help={eventHelp()} attributes={{ 'data-testid': 'event-summary' }}>
      <div className="space-y-3">
        <dl className="grid grid-cols-[9rem_1fr] gap-x-4 gap-y-1 text-sm sm:grid-cols-[9rem_1fr_9rem_1fr]">
          <ClassificationFacts event={event} />
          {event.declaredFigures && event.classification.physicalType === 'production_loss' && <DeclaredSummary figures={event.declaredFigures} />}
          <Row term="Source" testId="event-source"><SourceFact event={event} /></Row>
        </dl>
        <dl className="grid grid-cols-[9rem_1fr] gap-x-4 gap-y-1 text-sm">
          <Row term="Description">{event.description ? eventDescriptionText(event.description) : <Muted>No description</Muted>}</Row>
          {event.codingNote && <Row term="Coding note" testId="detail-coding-note">{event.codingNote}</Row>}
        </dl>
        <EventRetract event={event} />
      </div>
    </Section>
  );
}
