import { counterDelta } from '../counter-delta';
import { signalCandidate } from './signal-candidate';

const T0 = Date.UTC(2026, 10, 3, 2, 30, 0);
const at = (minutes: number) => new Date(T0 + minutes * 60_000);

describe('signalCandidate observed time (I08, ruling 8 Dec: coalesced provenance)', () => {
  it('merges touching observed runs of different bases into one interval; figures unchanged', () => {
    const samples = [-10, 10, 20, 40].map((m) => ({
      at: at(m),
      value: String(m + 10),
      quality: 'good' as const,
    }));
    const result = counterDelta(
      samples,
      {
        semanticType: 'counter',
        interpolation: 'linear',
        maxGapSeconds: 3600,
        canonicalUom: 't',
      },
      { from: at(0), to: at(30) },
    );
    const candidate = signalCandidate('mqtt', 's1', result);
    expect(result.segments.map((s) => s.basis)).toEqual([
      'estimated',
      'measured',
      'estimated',
    ]);
    expect(candidate.observed).toEqual([{ start: at(0), end: at(30) }]);
    expect(candidate.quantity?.toFixed()).toBe('30');
    expect(candidate.measured.toFixed()).toBe('10');
    expect(candidate.estimated.toFixed()).toBe('20');
  });
});
