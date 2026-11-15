import type { ConnectionFeedStatus, ConnectionView } from '@/api/v2/types/integrations';
import type { Tone } from './job-states';

/** The tone of each feed status, as the Subscription tab reads it (`subscriptionStatus`, page 56 ruling 10). */
const FEED_TONES: Readonly<Record<ConnectionFeedStatus, Tone>> = {
  connected: 'ok',
  disconnected: 'warning',
  parked: 'warning',
  persist_failed: 'error',
  no_lease: 'warning',
  paused: 'idle',
  draining: 'busy',
  stopped: 'idle',
  failed: 'error',
  created: 'idle',
  no_job: 'idle',
};

export type FeedCell = { kind: 'badge'; tone: Tone; label: string; since: string | null } | { kind: 'text'; label: string };

/**
 * What the list's Feed cell says (page 56 Ask 56.2, ruling 22): the server's feed status as a badge with when the last
 * message arrived (UI review 56.5); a source without a subscription reads "Not a subscription"; an MQTT row the server
 * sent without a feed reads "Not reported".
 */
export function feedCellOf(connection: Pick<ConnectionView, 'sourceType' | 'feed'>): FeedCell {
  const feed = connection.feed;
  if (feed) return { kind: 'badge', tone: FEED_TONES[feed.status] ?? 'idle', label: feed.label, since: feed.since ?? null };
  return { kind: 'text', label: connection.sourceType === 'mqtt' ? 'Not reported' : 'Not a subscription' };
}
