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

  describe('CANCELLED is terminal per event_id (controller ruling, P3 3.5)', () => {
    const cancelled = {
      id: 'e',
      sourceEventRevision: 3,
      sourceContentHash: 'h3',
      retracted: true,
    };

    it.each([
      [4, 'h4', false, 'after_cancel'],
      [4, 'h4', true, 'apply'],
      [3, 'h3', false, 'duplicate'],
      [3, 'hX', false, 'conflict'],
      [2, 'h2', false, 'out_of_order'],
    ] as const)(
      'retracted at rev 3 ← rev %d (%s, cancelled %p) → %s',
      (revision, contentHash, isCancel, expected) => {
        expect(
          decideEventRevision(cancelled, { revision, contentHash }, isCancel),
        ).toBe(expected);
      },
    );

    it('an event that is not retracted takes a higher revision as before', () => {
      expect(
        decideEventRevision(
          { ...cancelled, retracted: false },
          { revision: 4, contentHash: 'h4' },
        ),
      ).toBe('apply');
    });
  });
});
