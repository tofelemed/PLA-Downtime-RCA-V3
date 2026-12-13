import { Link } from 'react-router-dom';
import { useRcaCase, useRcaRecommendations } from '@/api/v2/queries/rca-cases';
import type { ProductionEventView } from '@/api/v2/types/events';
import { Button } from '@/features/ux-kit/controls/button';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { SimilarKnowledgePanel } from '@/features/rca-knowledge/similar-knowledge-panel';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { Section } from '@/features/ux-kit/page-layout';
import { RecommendationBadges } from './components/recommendation-badges';
import { investigationHelp } from './model/event-investigation-help';

export interface EventRcaPanelProps {
  event: ProductionEventView;
  /** kept for the event page's call; times are shown on the RCA pages */
  timezone?: string;
}

const LINK = 'text-sm font-medium text-primary hover:underline';

/** A titled part inside the investigation card or dialog. */
const PART = 'text-xs font-semibold uppercase tracking-wider text-muted-foreground';

/** The linked investigation by its name (page 30 ruling 19), "Open the linked investigation" while it loads or cannot be read. */
function LinkedInvestigation({ rcaId }: { rcaId: string }) {
  const investigation = useRcaCase(rcaId);
  const title = investigation.data?.title?.trim();
  return (
    <Link className={LINK} to={`/rca/${rcaId}`} data-testid="event-rca-case">
      {title || 'Open the linked investigation'}
      <ExitGlyph />
    </Link>
  );
}

/** The open recommendations, the linked investigation, or why there is none (rulings 18, 19). */
export function InvestigationState({ event }: { event: ProductionEventView }) {
  const { canWriteRca } = useCapabilities();
  const recommendations = useRcaRecommendations([event.id]);
  const items = recommendations.data ?? [];
  const recommended = event.states?.rca === 'required';
  return (
    <div className="space-y-2">
      <RecommendationBadges items={items} canDismiss={canWriteRca} />
      {event.rcaId && <LinkedInvestigation rcaId={event.rcaId} />}
      {!event.rcaId && items.length === 0 && <p className="text-sm text-muted-foreground">No investigation linked.</p>}
      {!canWriteRca && recommended && !event.rcaId && <p className="text-sm text-muted-foreground">Reliability engineers and manager approvers start investigations.</p>}
    </div>
  );
}

/** "Similar past investigations" (page 20's form part): one muted line when there are none. */
export function SimilarPastInvestigations({ eventId }: { eventId: string }) {
  return (
    <section aria-labelledby="similar-past-title" className="space-y-1">
      <h3 id="similar-past-title" className={PART}>
        Similar past investigations
      </h3>
      <SimilarKnowledgePanel eventId={eventId} headingHidden showLesson quietEmpty emptyText="No similar past investigation found." />
    </section>
  );
}

/**
 * "Create or link investigation" (RCA writers, until the event's investigation is completed — QA L14; opens
 * `/rca/new?eventId=`); nothing for anyone else.
 */
export function CreateOrLinkInvestigation({ event, size = 'sm' }: { event: ProductionEventView; size?: 'sm' | 'default' }) {
  const { canWriteRca } = useCapabilities();
  if (!canWriteRca || event.states?.rca === 'completed') return null;
  return (
    <Button asChild size={size} data-testid="open-link-rca">
      <Link to={`/rca/new?eventId=${encodeURIComponent(event.id)}`}>Create or link investigation</Link>
    </Button>
  );
}

/**
 * The report card "Investigation" (page 30 rulings 18, 19): "Create or link investigation" in the head, the open
 * recommendations, the linked investigation by name, and the part "Similar past investigations". The event page shows
 * the same parts in its Investigation dialog (owner 13 Dec 2026).
 */
export function EventRcaPanel({ event }: EventRcaPanelProps) {
  return (
    <Section framed title="Investigation" actions={<CreateOrLinkInvestigation event={event} />} help={investigationHelp()} attributes={{ 'data-testid': 'event-rca-panel' }}>
      <div className="space-y-4">
        <InvestigationState event={event} />
        <SimilarPastInvestigations eventId={event.id} />
      </div>
    </Section>
  );
}
