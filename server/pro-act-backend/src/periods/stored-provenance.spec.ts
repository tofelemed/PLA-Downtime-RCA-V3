import { perStepIntegrateRate } from '../../test/support/actuals-per-step-reference';
import { EngineSignal } from '../domain/actuals/actuals.types';
import {
  PeriodFinding,
  SourceSegment,
} from '../domain/actuals/period/period-actuals.types';
import { signalCandidate } from '../domain/actuals/period/signal-candidate';
import { storedColumnsOf } from './period-signal-summaries';
import { windowKey, WindowQuantities } from './signal-windows';
import { cappedProvenance, PROVENANCE_ENTRY_MAX } from './stored-provenance';

const T0 = Date.parse('2026-11-03T02:30:00Z');
const at = (seconds: number) => new Date(T0 + seconds * 1000);

const segment = (i: number): SourceSegment => ({
  source: 'signal:s1',
  from: at(i).toISOString(),
  to: at(i + 1).toISOString(),
  quantity: null,
  method: 'rate_integration/step:excluded',
  quality: 'excluded',
});
const finding = (code: string, i: number): PeriodFinding => ({
  code,
  severity: 'problem',
  from: at(i).toISOString(),
  to: at(i + 1).toISOString(),
});

describe('stored provenance cap (I08 review 1: figures never depend on the cap)', () => {
  it('leaves lists within the cap untouched', () => {
    const lists = { segments: [segment(0)], findings: [finding('gap', 0)] };
    expect(cappedProvenance(lists)).toEqual(lists);
  });

  it('keeps the first entries, every finding code once, and marks the cap with an info too_many_samples finding', () => {
    const findings = [
      ...Array.from({ length: PROVENANCE_ENTRY_MAX + 5 }, (_, i) =>
        finding('out_of_range', i),
      ),
      finding('gap', PROVENANCE_ENTRY_MAX + 10),
    ];
    const segments = Array.from({ length: PROVENANCE_ENTRY_MAX + 3 }, (_, i) =>
      segment(i),
    );
    const capped = cappedProvenance({ segments, findings });
    expect(capped.segments).toHaveLength(PROVENANCE_ENTRY_MAX);
    expect(capped.segments[0]).toBe(segments[0]);
    expect(capped.findings).toHaveLength(PROVENANCE_ENTRY_MAX + 2);
    expect(capped.findings[PROVENANCE_ENTRY_MAX]).toEqual(
      findings[findings.length - 1],
    );
    expect(capped.findings[PROVENANCE_ENTRY_MAX + 1]).toEqual({
      code: 'too_many_samples',
      severity: 'info',
      detail: {
        reason: 'provenance_capped',
        limit: PROVENANCE_ENTRY_MAX,
        segments: PROVENANCE_ENTRY_MAX + 3,
        findings: PROVENANCE_ENTRY_MAX + 6,
      },
    });
    expect(cappedProvenance(capped)).toEqual(capped);
  });

  it('a rate meter reading noise around 0 at a stopped line (~120 000 entries): memory holds the cap, figures equal the per-step engine (security review)', () => {
    const count = 80_001;
    const samples = Array.from({ length: count }, (_, i) => ({
      at: at(i),
      value: i % 2 === 0 ? '0.4' : '-0.4',
      quality: 'good' as const,
    }));
    const signal: EngineSignal = {
      semanticType: 'rate',
      interpolation: 'step',
      maxGapSeconds: 60,
      rateTimebase: 'h',
      expectedMin: '0',
      canonicalUom: 't',
    };
    const window = { from: at(0), to: at(count - 1) };
    const before = perStepIntegrateRate(samples, signal, window);
    expect(before.segments.length + before.exceptions.length).toBeGreaterThan(
      119_000,
    );
    const entry = WindowQuantities.of(samples, signal, [window]).get(
      windowKey(window),
    );
    if (entry?.quantity.engine !== 'rate_integration') throw new Error('rate');
    const result = entry.quantity.result;
    // in memory: the fold stopped appending at the cap, but kept folding
    expect(result.segments).toHaveLength(PROVENANCE_ENTRY_MAX);
    expect(entry.provenance?.omittedSegments).toBe(
      before.segments.length - PROVENANCE_ENTRY_MAX,
    );
    expect(result.quantity).toBe(before.quantity);
    expect(result.coverage).toEqual(before.coverage);
    expect(result.qualityState).toBe(before.qualityState);
    const candidate = signalCandidate('mqtt', 's1', result, entry.provenance);
    const reference = signalCandidate('mqtt', 's1', before);
    expect(candidate.quantity?.toFixed()).toBe(reference.quantity?.toFixed());
    expect(candidate.measured.toFixed()).toBe(reference.measured.toFixed());
    expect(candidate.estimated.toFixed()).toBe(reference.estimated.toFixed());
    expect(candidate.available).toBe(reference.available);
    expect(candidate.observed).toEqual(reference.observed);
    const marker = candidate.findings.find(
      (f) => f.code === 'too_many_samples',
    );
    expect(marker?.severity).toBe('info');
    expect(marker?.detail?.reason).toBe('provenance_capped');
    const stored = storedColumnsOf(candidate);
    expect(stored.segments).toHaveLength(PROVENANCE_ENTRY_MAX);
    expect(stored.quantity).toBe(reference.quantity?.toFixed());
    expect(stored.measured).toBe(reference.measured.toFixed());
    expect(
      stored.findings.filter((f) => f.code === 'too_many_samples'),
    ).toHaveLength(1);
  });
});
