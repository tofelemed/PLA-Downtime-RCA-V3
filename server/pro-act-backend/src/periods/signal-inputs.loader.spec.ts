import { EntityManager } from 'typeorm';
import { SampleStore, StoredSample } from '../signals/sample-store';
import { readAllSamples } from './signal-inputs.loader';

const T0 = Date.parse('2026-11-03T02:30:00Z');

/** A fake store answering keyset pages over `count` samples, one every 0.5 s. */
function pagedStore(count: number): {
  store: SampleStore;
  calls: Array<{ after: Date | null; limit: number }>;
} {
  const all: StoredSample[] = Array.from({ length: count }, (_, i) => ({
    observedAt: new Date(T0 + i * 500),
    value: String(i),
    stateName: null,
    quality: 'good',
    sourceRevision: '1',
    revisions: 1,
  }));
  const calls: Array<{ after: Date | null; limit: number }> = [];
  const store = {
    samplesPage: (
      _manager: EntityManager,
      query: { after: Date | null; from: Date; to: Date; limit: number },
    ) => {
      calls.push({ after: query.after, limit: query.limit });
      const start = query.after
        ? all.findIndex((s) => s.observedAt > (query.after as Date))
        : 0;
      return Promise.resolve(
        start < 0 ? [] : all.slice(start, start + query.limit),
      );
    },
  } as unknown as SampleStore;
  return { store, calls };
}

describe('readAllSamples (5.13a, I08): signals have no sample cap', () => {
  it('reads every sample in keyset pages, above the old 50 000 cap', async () => {
    const { store, calls } = pagedStore(57_600);
    const { samples, truncated } = await readAllSamples(
      {} as EntityManager,
      store,
      {
        tenantId: 't1',
        signalId: 's1',
        from: new Date(T0),
        to: new Date(T0 + 8 * 3_600_000),
        pageSize: 10_000,
        maxTotal: 2_000_000,
      },
    );
    expect(truncated).toBe(false);
    expect(samples).toHaveLength(57_600);
    expect(samples[57_599]).toMatchObject({ value: '57599', quality: 'good' });
    expect(calls).toHaveLength(6);
    expect(calls[0]).toEqual({ after: null, limit: 10_000 });
    expect(calls[1].after).toEqual(new Date(T0 + 9_999 * 500));
  });

  it('stops after a short page; an empty signal is one read', async () => {
    const { store, calls } = pagedStore(0);
    await expect(
      readAllSamples({} as EntityManager, store, {
        tenantId: 't1',
        signalId: 's1',
        from: new Date(T0),
        to: new Date(T0 + 1000),
        pageSize: 1000,
        maxTotal: 2_000_000,
      }),
    ).resolves.toEqual({ samples: [], truncated: false });
    expect(calls).toHaveLength(1);
  });

  it('security bound: past PERIOD_SAMPLE_MAX_TOTAL it stops reading and says truncated', async () => {
    const { store, calls } = pagedStore(57_600);
    const read = await readAllSamples({} as EntityManager, store, {
      tenantId: 't1',
      signalId: 's1',
      from: new Date(T0),
      to: new Date(T0 + 8 * 3_600_000),
      pageSize: 10_000,
      maxTotal: 25_000,
    });
    expect(read.truncated).toBe(true);
    expect(calls.map((c) => c.limit)).toEqual([10_000, 10_000, 5_001]);
  });
});
