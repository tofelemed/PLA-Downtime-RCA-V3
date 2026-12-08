import * as fc from 'fast-check';
import { EntityManager } from 'typeorm';
import {
  EngineSample,
  EngineSignal,
  SampleQuality,
  TimeWindow,
} from '../domain/actuals/actuals.types';
import { SampleStore, StoredSample } from '../signals/sample-store';
import { foldSamples } from './signal-inputs.loader';
import { PROVENANCE_ENTRY_MAX, WindowQuantities } from './signal-windows';

const T0 = Date.parse('2026-11-03T02:30:00Z');
const at = (seconds: number) => new Date(T0 + seconds * 1000);

/** A fake store answering keyset pages per signal version over the given samples (oldest first). */
function pagedStore(bySignal: Record<string, EngineSample[]>): {
  store: SampleStore;
  calls: Array<{ signalId: string; after: Date | null; limit: number }>;
} {
  const calls: Array<{ signalId: string; after: Date | null; limit: number }> =
    [];
  const store = {
    samplesPage: (
      _manager: EntityManager,
      query: {
        signalId: string;
        after: Date | null;
        from: Date;
        to: Date;
        limit: number;
      },
    ) => {
      calls.push({
        signalId: query.signalId,
        after: query.after,
        limit: query.limit,
      });
      const rows = (bySignal[query.signalId] ?? []).filter(
        (s) =>
          s.at >= query.from &&
          s.at <= query.to &&
          (!query.after || s.at > query.after),
      );
      return Promise.resolve(
        rows.slice(0, query.limit).map(
          (s): StoredSample => ({
            observedAt: s.at,
            value: s.value === null ? null : String(s.value),
            stateName: null,
            quality: s.quality,
            sourceRevision: '1',
            revisions: 1,
          }),
        ),
      );
    },
  } as unknown as SampleStore;
  return { store, calls };
}

/** The quantities read page by page through `foldSamples`, every version merged. */
async function paged(
  bySignal: Record<string, EngineSample[]>,
  of: { signal: EngineSignal; windows: TimeWindow[]; pageSize: number },
) {
  const { store } = pagedStore(bySignal);
  const sink = new WindowQuantities(of.signal, of.windows);
  const read = await foldSamples({} as EntityManager, store, {
    tenantId: 't1',
    signalIds: Object.keys(bySignal),
    from: at(-100_000),
    to: at(100_000),
    pageSize: of.pageSize,
    maxTotal: 2_000_000,
    sink,
  });
  return { read, quantities: sink.finish() };
}

/** The whole-period path: every version's samples in one array (versions in order, then by time). */
const whole = (
  bySignal: Record<string, EngineSample[]>,
  signal: EngineSignal,
  windows: TimeWindow[],
) => WindowQuantities.of(Object.values(bySignal).flat(), signal, windows);

const sample = (
  seconds: number,
  value: number,
  quality: SampleQuality = 'good',
): EngineSample => ({ at: at(seconds), value: String(value), quality });

const counter = (overrides: Partial<EngineSignal> = {}): EngineSignal => ({
  semanticType: 'counter',
  interpolation: 'step',
  maxGapSeconds: 60,
  resetPolicy: 'detect_drop',
  rolloverModulus: '1000',
  rateTimebase: 'h',
  expectedMax: '100000',
  canonicalUom: 't',
  ...overrides,
});

const rate = (overrides: Partial<EngineSignal> = {}): EngineSignal => ({
  semanticType: 'rate',
  interpolation: 'step',
  maxGapSeconds: 60,
  rateTimebase: 'h',
  expectedMax: '50',
  canonicalUom: 't',
  ...overrides,
});

/**
 * Two versions over one period: a run that straddles every cut, a gap longer than maxGap, a bad-quality run, a
 * rollover, a value on the window start and end, a reading the two versions share, the last value before the window
 * and the first one after it.
 */
const FIXTURE: Record<string, EngineSample[]> = {
  v1: [
    sample(-50, 900),
    sample(-10, 905),
    sample(0, 910),
    sample(20, 915),
    sample(40, 920, 'bad'),
    sample(50, 925, 'bad'),
    sample(60, 930),
    sample(200, 960),
    sample(230, 990),
    sample(250, 4),
  ],
  v2: [
    sample(250, 5),
    sample(280, 20),
    sample(300, 25),
    sample(330, 31.5),
    sample(360, 40),
    sample(400, 41),
  ],
};
const COUNT = Object.values(FIXTURE).flat().length;

/** The slice windows (one ends on a reading, one between readings) and their 45 s lag shifts. */
const WINDOWS: TimeWindow[] = [
  { from: at(0), to: at(300) },
  { from: at(5), to: at(345) },
  { from: at(45), to: at(345) },
  { from: at(50), to: at(390) },
  { from: at(260), to: at(270) },
];

const RATE_FIXTURE: Record<string, EngineSample[]> = {
  v1: [
    sample(-30, 12),
    sample(0, 12),
    sample(15, 60),
    sample(30, -1),
    sample(45, 18, 'bad'),
    sample(60, 18, 'uncertain'),
    sample(75, 24),
    sample(200, 24),
    sample(230, 30),
  ],
  v2: [sample(230, 31), sample(250, 33), sample(300, 30), sample(400, 30)],
};

describe('foldSamples (5.13a-b, I08): paged quantification equals the whole period', () => {
  it.each([1, 2, 7, COUNT, COUNT + 1])(
    'counter, step and linear, page size %i: every window identical to the whole-array result',
    async (pageSize) => {
      for (const signal of [counter(), counter({ interpolation: 'linear' })]) {
        const result = await paged(FIXTURE, {
          signal,
          windows: WINDOWS,
          pageSize,
        });
        expect(result.read).toEqual({ count: COUNT, truncated: false });
        expect(result.quantities).toEqual(whole(FIXTURE, signal, WINDOWS));
      }
    },
  );

  it.each([1, 2, 7, 13, 14])(
    'rate, step and linear, page size %i: every window identical to the whole-array result',
    async (pageSize) => {
      for (const signal of [rate(), rate({ interpolation: 'linear' })]) {
        const result = await paged(RATE_FIXTURE, {
          signal,
          windows: WINDOWS,
          pageSize,
        });
        expect(result.quantities).toEqual(whole(RATE_FIXTURE, signal, WINDOWS));
      }
    },
  );

  it('every page size from 1 to the full count cuts the fixture at every sample boundary, same figures', async () => {
    const signal = counter({ interpolation: 'linear' });
    const expected = whole(FIXTURE, signal, WINDOWS);
    for (let pageSize = 1; pageSize <= COUNT; pageSize += 1) {
      const result = await paged(FIXTURE, {
        signal,
        windows: WINDOWS,
        pageSize,
      });
      expect(result.quantities).toEqual(expected);
    }
  });

  it('property: random samples over 1–3 versions, any page size, any window — identical', async () => {
    const sampleArb = fc.record({
      second: fc.integer({ min: -60, max: 400 }),
      step: fc.integer({ min: 0, max: 30 }),
      quality: fc.constantFrom<SampleQuality>(
        'good',
        'good',
        'uncertain',
        'bad',
      ),
    });
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.array(sampleArb, { maxLength: 25 }), {
          minLength: 1,
          maxLength: 3,
        }),
        fc.integer({ min: 1, max: 9 }),
        fc.constantFrom('counter', 'rate'),
        fc.constantFrom<'step' | 'linear'>('step', 'linear'),
        fc.tuple(
          fc.integer({ min: -30, max: 350 }),
          fc.integer({ min: 1, max: 200 }),
        ),
        async (versions, pageSize, type, interpolation, [from, length]) => {
          const bySignal: Record<string, EngineSample[]> = {};
          versions.forEach((raw, index) => {
            let value = 100;
            const ordered = [...raw].sort((a, b) => a.second - b.second);
            const unique = ordered.filter(
              (r, i) => i === 0 || r.second !== ordered[i - 1].second,
            );
            bySignal[`v${index}`] = unique.map((r) => {
              value = r.step > 27 ? r.step : value + r.step;
              return sample(
                r.second,
                type === 'rate' ? r.step : value,
                r.quality,
              );
            });
          });
          const signal =
            type === 'rate'
              ? rate({ interpolation })
              : counter({ interpolation });
          const windows = [
            { from: at(from), to: at(from + length) },
            { from: at(from + 45), to: at(from + length + 45) },
          ];
          const result = await paged(bySignal, { signal, windows, pageSize });
          expect(result.quantities).toEqual(whole(bySignal, signal, windows));
        },
      ),
      { numRuns: 300 },
    );
  });

  it('reads every sample in keyset pages, above the old 50 000 cap', async () => {
    const all = Array.from({ length: 57_600 }, (_, i) => sample(i / 2, i));
    const { store, calls } = pagedStore({ s1: all });
    const sink = new WindowQuantities(counter(), [
      { from: at(0), to: at(8 * 3600) },
    ]);
    const read = await foldSamples({} as EntityManager, store, {
      tenantId: 't1',
      signalIds: ['s1'],
      from: at(0),
      to: at(8 * 3600),
      pageSize: 10_000,
      maxTotal: 2_000_000,
      sink,
    });
    expect(read).toEqual({ count: 57_600, truncated: false });
    expect(calls).toHaveLength(6);
    expect(calls[0]).toMatchObject({ after: null, limit: 10_000 });
    expect(calls[1].after).toEqual(at(9_999 / 2));
  });

  it('stops after a short page; an empty signal is one read', async () => {
    const { store, calls } = pagedStore({ s1: [] });
    const read = await foldSamples({} as EntityManager, store, {
      tenantId: 't1',
      signalIds: ['s1'],
      from: at(0),
      to: at(1),
      pageSize: 1000,
      maxTotal: 2_000_000,
      sink: new WindowQuantities(counter(), [{ from: at(0), to: at(1) }]),
    });
    expect(read).toEqual({ count: 0, truncated: false });
    expect(calls).toHaveLength(1);
  });

  it('security bound: past maxTotal samples it stops reading and says truncated', async () => {
    const all = Array.from({ length: 57_600 }, (_, i) => sample(i / 2, i));
    const { store, calls } = pagedStore({ s1: all });
    const read = await foldSamples({} as EntityManager, store, {
      tenantId: 't1',
      signalIds: ['s1'],
      from: at(0),
      to: at(8 * 3600),
      pageSize: 10_000,
      maxTotal: 25_000,
      sink: new WindowQuantities(counter(), []),
    });
    expect(read).toEqual({ count: 25_001, truncated: true });
    expect(calls).toHaveLength(3);
  });

  it('security bound: past PROVENANCE_ENTRY_MAX entries in a window it stops and says truncated', async () => {
    const { store } = pagedStore({ s1: [sample(0, 1), sample(1, 2)] });
    const sink = {
      push: () => undefined,
      size: () => PROVENANCE_ENTRY_MAX + 1,
    };
    const read = await foldSamples({} as EntityManager, store, {
      tenantId: 't1',
      signalIds: ['s1'],
      from: at(0),
      to: at(10),
      pageSize: 1000,
      maxTotal: 2_000_000,
      sink,
    });
    expect(read).toEqual({ count: 1, truncated: true });
  });

  it('a full page that does not move the cursor past the last instant is an error, never an endless loop', async () => {
    const stuck = {
      samplesPage: () =>
        Promise.resolve([
          {
            observedAt: at(0),
            value: '1',
            stateName: null,
            quality: 'good',
            sourceRevision: '1',
            revisions: 1,
          },
        ]),
    } as unknown as SampleStore;
    await expect(
      foldSamples({} as EntityManager, stuck, {
        tenantId: 't1',
        signalIds: ['s1'],
        from: at(0),
        to: at(10),
        pageSize: 1,
        maxTotal: 2_000_000,
        sink: new WindowQuantities(counter(), []),
      }),
    ).rejects.toThrow('did not advance');
  });
});
