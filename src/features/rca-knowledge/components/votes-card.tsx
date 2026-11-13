import type { RcaKnowledgeView } from '@/api/v2/types/rca-knowledge';
import { Section } from '@/features/ux-kit/page-layout';
import { votesHelp } from '../model/entry-help';
import { VoteButtons } from './knowledge-actions';

/** "Was this helpful?" (page 25 ruling 13): one vote per person; the page leaves the card out for read-only roles. */
export function VotesCard({ entry }: { entry: RcaKnowledgeView }) {
  return (
    <Section framed title="Was this helpful?" help={votesHelp()}>
      <VoteButtons entry={entry} />
    </Section>
  );
}
