import { SimilarKnowledgePanel } from '@/features/rca-knowledge/similar-knowledge-panel';
import { Section } from '@/features/ux-kit/page-layout';

/**
 * Similar past investigations in step 1 of Start investigation (page 20 Ask 2, ruling 11; owner P03 D10): one framed card
 * that names the list once, with page 24's neutral record-quality and lesson badges and its own empty words, no "?".
 */
export function SimilarCard({ eventId }: { eventId: string }) {
  return (
    <Section framed title="Similar past investigations" headingLevel={3}>
      <SimilarKnowledgePanel eventId={eventId} headingHidden showLesson emptyText="No similar past investigation found." />
    </Section>
  );
}
