import { SimilarKnowledgePanel } from '@/features/rca-knowledge/similar-knowledge-panel';
import { Section } from '@/features/ux-kit/page-layout';
import { similarHelp } from '../model/new-case-help';

/**
 * Similar past investigations, open and loaded with the page (page 20 Ask 2, ruling 11): one framed card that names the
 * list once, with page 24's neutral record-quality and lesson badges and its own empty words.
 */
export function SimilarCard({ eventId }: { eventId: string }) {
  return (
    <Section framed title="Similar past investigations" help={similarHelp()}>
      <SimilarKnowledgePanel eventId={eventId} headingHidden showLesson emptyText="No similar past investigation found." />
    </Section>
  );
}
