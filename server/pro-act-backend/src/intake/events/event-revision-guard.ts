import { compareSourceRevisions } from '../source-object-ordering';
import { SourceEventRef } from './source-event';

/**
 * What a gateway message does to the event it names (06 §4.3 "revision first", P3-2):
 * - `create`        no event of this connection and id yet
 * - `apply`         a higher revision, or an event the source never versioned (created before P3-2)
 * - `duplicate`     the stored revision with the same content (QoS 1 redelivery, restart resend)
 * - `out_of_order`  a lower revision: ignored and counted
 * - `conflict`      the stored revision with different content: quarantined `order_conflict`
 */
export type EventRevisionDecision =
  | 'create'
  | 'apply'
  | 'duplicate'
  | 'out_of_order'
  | 'conflict';

/**
 * Judged against the revision and content hash stored on the event, never against raw rows or source objects,
 * so it still holds after their 30-day pruning (06 §4.6). Arrival order and `published_at` never decide.
 */
export function decideEventRevision(
  stored: SourceEventRef | null,
  incoming: { revision: number; contentHash: string },
): EventRevisionDecision {
  if (!stored) return 'create';
  if (stored.sourceEventRevision === null) return 'apply';
  const order = compareSourceRevisions(
    String(stored.sourceEventRevision),
    String(incoming.revision),
  );
  if (order === null) return 'conflict';
  if (order !== 0) return order > 0 ? 'apply' : 'out_of_order';
  return stored.sourceContentHash === incoming.contentHash
    ? 'duplicate'
    : 'conflict';
}
