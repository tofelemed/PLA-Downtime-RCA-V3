import { PROVENANCE_ENTRY_MAX, ProvenanceRuns } from './provenance-runs';

const T0 = Date.parse('2026-11-03T02:30:00Z');
const iso = (seconds: number) => new Date(T0 + seconds * 1000).toISOString();

describe('ProvenanceRuns memory cap (I08 security review)', () => {
  it('past the cap keeps every exception code once, counts the rest, and keeps folding the totals', () => {
    const runs = new ProvenanceRuns();
    const total = PROVENANCE_ENTRY_MAX + 10;
    for (let i = 0; i < total; i += 1) {
      const kind = i % 2 === 0 ? 'integral' : 'excluded';
      runs.addSegment({
        from: iso(i),
        to: iso(i + 1),
        kind,
        quantity: kind === 'integral' ? '1' : null,
        basis: kind === 'integral' ? 'measured' : null,
      });
      if (kind === 'excluded') {
        runs.addException({
          code: 'out_of_range',
          from: iso(i),
          to: iso(i + 1),
        });
      }
    }
    runs.addException({ code: 'gap', from: iso(total), to: iso(total + 1) });
    expect(runs.segments).toHaveLength(PROVENANCE_ENTRY_MAX);
    expect(runs.omittedSegments).toBe(10);
    expect(runs.exceptions.length).toBe(total / 2 + 1);
    expect(runs.totals.measured.toFixed()).toBe(String(total / 2));
    expect(runs.totals.measuredMs).toBe((total / 2) * 1000);
    expect(runs.totals.excludedMs).toBe((total / 2) * 1000);
    expect(runs.totals.observed).toHaveLength(total / 2);
  });

  it('a full exception list still takes a new code but counts a repeated one', () => {
    const runs = new ProvenanceRuns();
    for (let i = 0; i < PROVENANCE_ENTRY_MAX; i += 1) {
      runs.addSegment({
        from: iso(i),
        to: iso(i + 1),
        kind: 'excluded',
        quantity: null,
        basis: null,
      });
      runs.addException({
        code: 'bad_quality',
        from: iso(2 * i),
        to: iso(2 * i + 1),
      });
    }
    runs.addException({ code: 'bad_quality', from: iso(-5), to: iso(-4) });
    runs.addException({ code: 'reset_unresolved', from: iso(-3), to: iso(-2) });
    expect(runs.exceptions).toHaveLength(PROVENANCE_ENTRY_MAX + 1);
    expect(runs.exceptions[PROVENANCE_ENTRY_MAX].code).toBe('reset_unresolved');
    expect(runs.omittedExceptions).toBe(1);
  });
});
