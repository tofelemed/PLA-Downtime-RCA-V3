import { usePublishKnowledge, useShareKnowledge, useVoteKnowledge } from '@/api/v2/queries/rca-knowledge';

export interface EntryCommands {
  publish: ReturnType<typeof usePublishKnowledge>;
  share: ReturnType<typeof useShareKnowledge>;
  vote: ReturnType<typeof useVoteKnowledge>;
  /** the last refusal of any of the three, shown once above the entry's cards (412 when someone changed the entry) */
  error: unknown;
}

/**
 * The entry's three commands, held by the page so the header buttons and the Votes card act through them and their
 * refusal shows once in the body (no error under a header button). Same requests as before: publish / unpublish and
 * share / unshare with the row version the user saw, a vote with its idempotency key.
 */
export function useEntryCommands(): EntryCommands {
  const publish = usePublishKnowledge();
  const share = useShareKnowledge();
  const vote = useVoteKnowledge();
  return { publish, share, vote, error: publish.error ?? share.error ?? vote.error ?? null };
}
