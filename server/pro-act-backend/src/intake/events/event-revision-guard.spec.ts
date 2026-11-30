import {
  decideEventRevision,
  EventRevisionDecision,
} from './event-revision-guard';

type StoredCase = { rev: number | null; hash: string | null } | null;

/** 06 §4.3 revision first, judged against the revision and content stored on the event (P3-2). */
describe('decideEventRevision', () => {
  const CASES: Array<[StoredCase, number, string, EventRevisionDecision]> = [
    [null, 1, 'h1', 'create'],
    [{ rev: 2, hash: 'h2' }, 3, 'h3', 'apply'],
    [{ rev: 3, hash: 'h3' }, 2, 'h2', 'out_of_order'],
    [{ rev: 2, hash: 'h2' }, 2, 'h2', 'duplicate'],
    [{ rev: 2, hash: 'h2' }, 2, 'hX', 'conflict'],
  ];

  it.each(CASES)(
    '%j ← rev %d → %s',
    (stored, revision, contentHash, expected) => {
      const ref = stored && {
        id: 'e',
        sourceEventRevision: stored.rev,
        sourceContentHash: stored.hash,
      };
      expect(decideEventRevision(ref, { revision, contentHash })).toBe(
        expected,
      );
    },
  );

  it('an event the source never versioned (created before P3-2) takes any revision', () => {
    const legacy = {
      id: 'e',
      sourceEventRevision: null,
      sourceContentHash: null,
    };
    expect(
      decideEventRevision(legacy, { revision: 1, contentHash: 'h1' }),
    ).toBe('apply');
  });

  it('gaps are fine and the numbers compare as numbers, not text (9 → 10)', () => {
    const stored = { id: 'e', sourceEventRevision: 9, sourceContentHash: 'h9' };
    expect(
      decideEventRevision(stored, { revision: 10, contentHash: 'h10' }),
    ).toBe('apply');
    expect(
      decideEventRevision(stored, { revision: 1, contentHash: 'h1' }),
    ).toBe('out_of_order');
  });
});
