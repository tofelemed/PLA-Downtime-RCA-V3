import type { RcaKnowledgeView } from '@/api/v2/types/rca-knowledge';
import { FactRows } from '@/features/rca/case/actions/fact-rows';
import { Section } from '@/features/ux-kit/page-layout';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import type { EntryCommands } from '../hooks/use-entry-commands';
import { VoteButtons } from './knowledge-actions';

export interface VotesCardProps {
  entry: RcaKnowledgeView;
  vote: EntryCommands['vote'];
  /** read-only roles see the counts without the buttons (page 25 ruling 13) */
  canVote: boolean;
}

/**
 * "Was this helpful?" (page 25 ruling 13): the helpful and not-helpful counts as label + value rows, and for those who
 * may vote the two vote toggles in the head (one vote per person; the chosen one selected).
 */
export function VotesCard({ entry, vote, canVote }: VotesCardProps) {
  const { number } = useNumberFormat();
  return (
    <Section framed title="Was this helpful?" actionsBesideHelp actions={canVote ? <VoteButtons entry={entry} vote={vote} /> : undefined}>
      <FactRows
        facts={[
          { label: 'Helpful', value: number(entry.helpfulCount), testId: 'knowledge-helpful' },
          { label: 'Not helpful', value: number(entry.notHelpfulCount), testId: 'knowledge-not-helpful' },
        ]}
      />
    </Section>
  );
}
