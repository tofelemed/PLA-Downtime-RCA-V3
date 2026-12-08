import { IngestionJobState } from '../../../entities/ingestion-job.entity';
import { ParkedReason } from './subscription-health';

/** Whether an MQTT connection's feed is receiving (page 56 B1): one status of its subscribe job. */
export type FeedStatus =
  | 'no_job'
  | 'connected'
  | 'disconnected'
  | 'parked'
  | 'persist_failed'
  | 'no_lease'
  | 'paused'
  | 'draining'
  | 'stopped'
  | 'failed'
  | 'created';

interface FeedState {
  status: FeedStatus;
  label: string;
}

export interface FeedStatusView extends FeedState {
  /**
   * When the connection's last message arrived (ISO, UI review 56.5, owner D27): the later of the subscription's live
   * `lastMessageAt` (cleared when the data intake restarts) and the newest stored delivery; null when none arrived.
   */
  since: string | null;
}

/** Facts read outside the subscribe job: the newest stored delivery of the connection (replays excluded). */
export interface FeedHistory {
  lastStoredAt: Date | null;
}

/** The parts of an `ingestion_jobs` row the feed status reads. */
export interface FeedJob {
  state: IngestionJobState;
  leaseExpiry: Date | null;
  health: Record<string, unknown> | null;
  scope: Record<string, unknown>;
  createdAt: Date;
}

const view = (status: FeedStatus, label: string): FeedState => ({
  status,
  label,
});

/** Statuses read from the job state alone, before its health. */
const BY_STATE: Partial<Record<IngestionJobState, FeedState>> = {
  failed: view('failed', 'Failed'),
  paused: view('paused', 'Paused (broker queues in the persistent session)'),
  stopped: view('stopped', 'Stopped (broker session dropped)'),
  created: view('created', 'Created, not started'),
};

const PARKED_LABELS: Readonly<Record<ParkedReason, string>> = {
  duplicate_feed: 'Parked: duplicate feed',
  profile_kind_removed: 'Parked: message profile no longer supported',
};

/** The label of a stored park reason; an unknown one reads as plain "Parked". */
function parkedLabel(reason: string): string {
  const known = (Object.keys(PARKED_LABELS) as ParkedReason[]).find(
    (candidate) => candidate === reason,
  );
  return known ? PARKED_LABELS[known] : 'Parked';
}

function healthStatus(
  job: FeedJob,
  health: Record<string, unknown>,
  now: number,
): FeedState {
  if (typeof health.parkedReason === 'string')
    return view('parked', parkedLabel(health.parkedReason));
  const failed = health.persistFailed;
  if (typeof failed === 'object' && failed !== null)
    return view('persist_failed', 'Receiving but cannot persist');
  if (job.leaseExpiry !== null && new Date(job.leaseExpiry).getTime() < now)
    return view('no_lease', 'No live lease (waiting for the data intake)');
  if (health.connected !== true) return view('disconnected', 'Disconnected');
  if (job.state === 'draining')
    return view('draining', 'Draining (finishing in flight, then stops)');
  return view('connected', 'Connected');
}

/**
 * The feed status from the subscribe job and its last heartbeat health, with the rules of the console's
 * `subscriptionStatus` (design §8 "health must not lie"): Connected only from a client that reports a connection
 * under a live lease; a park, a persist failure, an expired lease and a disconnect each say so.
 */
export function feedStatusOf(
  job: FeedJob | null,
  now: number,
  history: FeedHistory = { lastStoredAt: null },
): FeedStatusView {
  return { ...feedStateOf(job, now), since: lastMessageOf(job, history) };
}

function feedStateOf(job: FeedJob | null, now: number): FeedState {
  if (!job) return view('no_job', 'No subscription yet');
  const byState = BY_STATE[job.state];
  if (byState) return byState;
  return healthStatus(job, job.health ?? {}, now);
}

/** The later of the live last message and the newest stored delivery, as ISO; null when neither is known. */
function lastMessageOf(
  job: FeedJob | null,
  history: FeedHistory,
): string | null {
  const live = job?.health?.lastMessageAt;
  const times = [
    typeof live === 'string' ? Date.parse(live) : Number.NaN,
    history.lastStoredAt
      ? new Date(history.lastStoredAt).getTime()
      : Number.NaN,
  ].filter(Number.isFinite);
  return times.length > 0 ? new Date(Math.max(...times)).toISOString() : null;
}

/** The connection's subscription job: the non-stopped `scope.mode = subscribe` job, else its newest stopped one. */
export function subscribeJobOf<T extends FeedJob>(
  jobs: readonly T[],
): T | null {
  const subscriptions = jobs.filter((job) => job.scope?.mode === 'subscribe');
  const live = subscriptions.find((job) => job.state !== 'stopped');
  if (live) return live;
  const newest = [...subscriptions].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
  return newest[0] ?? null;
}
