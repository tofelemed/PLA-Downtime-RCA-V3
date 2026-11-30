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
      since: null,
    });
  });

  it('reads Disconnected when the client reports no connection', () => {
    expect(feedStatusOf(job({ health: { connected: false } }), NOW)).toEqual({
      status: 'disconnected',
      label: 'Disconnected',
      since: null,
    });
  });

  it('reads Parked for a duplicate feed, before the connection check', () => {
    const parked = job({
      health: { connected: false, parkedReason: 'duplicate_feed' },
    });
    expect(feedStatusOf(parked, NOW)).toMatchObject({
      status: 'parked',
      label: 'Parked: duplicate feed',
    });
  });

  it('reads Parked for a legacy profile kind while LEGACY_INTAKE_ENABLED is off (P3 3.2)', () => {
    const parked = job({
      health: { connected: false, parkedReason: 'legacy_profile_switched_off' },
    });
    expect(feedStatusOf(parked, NOW)).toMatchObject({
      status: 'parked',
      label: 'Parked: legacy profile switched off',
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
    expect(
      feedStatusOf(job({ leaseExpiry: new Date(EARLIER) }), NOW),
    ).toMatchObject({
      status: 'no_lease',
      label: 'No live lease (waiting for the data intake)',
    });
  });

  it('reads paused, stopped, created, draining and failed jobs by their state', () => {
    expect(feedStatusOf(job({ state: 'paused' }), NOW).status).toBe('paused');
    expect(feedStatusOf(job({ state: 'stopped' }), NOW)).toMatchObject({
      status: 'stopped',
      label: 'Stopped (broker session dropped)',
    });
    expect(feedStatusOf(job({ state: 'created' }), NOW).label).toBe(
      'Created, not started',
    );
    expect(feedStatusOf(job({ state: 'draining' }), NOW).status).toBe(
      'draining',
    );
    expect(feedStatusOf(job({ state: 'failed' }), NOW)).toMatchObject({
      status: 'failed',
      label: 'Failed',
    });
  });

  it('reads no job as no subscription yet', () => {
    expect(feedStatusOf(null, NOW)).toEqual({
      status: 'no_job',
      label: 'No subscription yet',
      since: null,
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

describe('feedStatusOf since (UI review 56.5, owner D27): when the last message arrived', () => {
  const STORED = new Date('2026-10-11T07:07:29Z');

  it('takes the newest stored delivery when the live health has no message since the data intake restarted', () => {
    const view = feedStatusOf(job({ health: { connected: false } }), NOW, {
      lastStoredAt: STORED,
    });
    expect(view).toEqual({
      status: 'disconnected',
      label: 'Disconnected',
      since: '2026-10-11T07:07:29.000Z',
    });
  });

  it('takes the later of the live last message and the newest stored delivery', () => {
    const live = job({
      health: { connected: true, lastMessageAt: '2026-10-28T15:58:00Z' },
    });
    expect(feedStatusOf(live, NOW, { lastStoredAt: STORED }).since).toBe(
      '2026-10-28T15:58:00.000Z',
    );
    const older = job({
      health: { connected: true, lastMessageAt: '2026-10-01T00:00:00Z' },
    });
    expect(feedStatusOf(older, NOW, { lastStoredAt: STORED }).since).toBe(
      '2026-10-11T07:07:29.000Z',
    );
  });

  it('keeps the last message for a feed without a live job, and null when none ever arrived', () => {
    expect(feedStatusOf(null, NOW, { lastStoredAt: STORED }).since).toBe(
      '2026-10-11T07:07:29.000Z',
    );
    expect(feedStatusOf(job({ state: 'stopped' }), NOW).since).toBeNull();
  });

  it('ignores a malformed live time', () => {
    const odd = job({ health: { connected: false, lastMessageAt: 'soon' } });
    expect(feedStatusOf(odd, NOW).since).toBeNull();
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
