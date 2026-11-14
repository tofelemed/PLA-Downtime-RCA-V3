import { feedStatusOf, subscribeJobOf, FeedJob } from './feed-status';

const NOW = Date.parse('2026-10-28T16:00:00Z');
const LATER = '2026-10-28T16:01:00Z';
const EARLIER = '2026-10-28T15:59:00Z';

const job = (patch: Partial<FeedJob> = {}): FeedJob => ({
  state: 'running',
  leaseExpiry: new Date(LATER),
  health: { connected: true },
  scope: { mode: 'subscribe' },
  createdAt: new Date('2026-10-01T00:00:00Z'),
  ...patch,
});

describe('feedStatusOf (page 56 B1, the console rules of mqtt-health.ts)', () => {
  it('reads Connected only from a running job whose client is connected under a live lease', () => {
    expect(feedStatusOf(job(), NOW)).toEqual({
      status: 'connected',
      label: 'Connected',
    });
  });

  it('reads Disconnected when the client reports no connection', () => {
    expect(feedStatusOf(job({ health: { connected: false } }), NOW)).toEqual({
      status: 'disconnected',
      label: 'Disconnected',
    });
  });

  it('reads Parked for a duplicate feed, before the connection check', () => {
    const parked = job({
      health: { connected: false, parkedReason: 'duplicate_feed' },
    });
    expect(feedStatusOf(parked, NOW)).toEqual({
      status: 'parked',
      label: 'Parked: duplicate feed',
    });
  });

  it('reads a persist failure as receiving but not persisting', () => {
    const failed = job({
      health: { connected: true, persistFailed: { at: EARLIER, error: 'x' } },
    });
    expect(feedStatusOf(failed, NOW).status).toBe('persist_failed');
    expect(feedStatusOf(failed, NOW).label).toBe(
      'Receiving but cannot persist',
    );
  });

  it('reads an expired lease as waiting for the data intake', () => {
    expect(feedStatusOf(job({ leaseExpiry: new Date(EARLIER) }), NOW)).toEqual({
      status: 'no_lease',
      label: 'No live lease (waiting for the data intake)',
    });
  });

  it('reads paused, stopped, created, draining and failed jobs by their state', () => {
    expect(feedStatusOf(job({ state: 'paused' }), NOW).status).toBe('paused');
    expect(feedStatusOf(job({ state: 'stopped' }), NOW)).toEqual({
      status: 'stopped',
      label: 'Stopped (broker session dropped)',
    });
    expect(feedStatusOf(job({ state: 'created' }), NOW).label).toBe(
      'Created, not started',
    );
    expect(feedStatusOf(job({ state: 'draining' }), NOW).status).toBe(
      'draining',
    );
    expect(feedStatusOf(job({ state: 'failed' }), NOW)).toEqual({
      status: 'failed',
      label: 'Failed',
    });
  });

  it('reads no job as no subscription yet', () => {
    expect(feedStatusOf(null, NOW)).toEqual({
      status: 'no_job',
      label: 'No subscription yet',
    });
  });

  it('treats a missing or malformed health record as not connected', () => {
    expect(feedStatusOf(job({ health: null }), NOW).status).toBe(
      'disconnected',
    );
    expect(
      feedStatusOf(job({ health: { connected: 'yes' } }), NOW).status,
    ).toBe('disconnected');
  });
});

describe('subscribeJobOf', () => {
  it('picks the non-stopped subscribe job, else the newest stopped one, and ignores pull jobs', () => {
    const pull = job({ scope: { case: 'api' }, state: 'running' });
    const old = job({ state: 'stopped', createdAt: new Date('2026-10-01') });
    const newer = job({ state: 'stopped', createdAt: new Date('2026-10-05') });
    const live = job({ state: 'running', createdAt: new Date('2026-10-02') });
    expect(subscribeJobOf([pull, old, live, newer])).toBe(live);
    expect(subscribeJobOf([pull, old, newer])).toBe(newer);
    expect(subscribeJobOf([pull])).toBeNull();
  });
});
