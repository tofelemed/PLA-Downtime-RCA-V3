import { useEventRcaEvidence } from '@/api/v2/queries/rca-cases';
import { EventBand } from './event-band';
import { EventCaseForm } from './event-case-form';
import { EvidenceCard } from './evidence-card';
import { SimilarCard } from './similar-card';
import { useEventCaseFacts } from './use-event-case-facts';

export interface EventCaseSectionProps {
  eventId: string;
  initialMode?: 'new' | 'existing';
  /** "Start RCA" from a loss line: linked to the case as well, after the event */
  lossLineId?: string | null;
}

/**
 * The event-driven part of `/rca/new?eventId=` (page 20 rulings 2 and 4): the band states the event once; from 1280 px
 * the Investigation card sits on the left and the Evidence package and Similar past investigations on the right (the
 * design system's inspector width); below 1280 px one column in the same order, which is also the reading and focus order.
 */
export function EventCaseSection({ eventId, initialMode = 'new', lossLineId = null }: EventCaseSectionProps) {
  const evidence = useEventRcaEvidence(eventId);
  const facts = useEventCaseFacts(evidence.data);
  return (
    <>
      <EventBand evidence={evidence} facts={facts} />
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <EventCaseForm eventId={eventId} evidence={evidence.data} facts={facts} initialMode={initialMode} lossLineId={lossLineId} />
        <div className="min-w-0 space-y-4">
          <EvidenceCard evidence={evidence} />
          <SimilarCard eventId={eventId} />
        </div>
      </div>
    </>
  );
}
