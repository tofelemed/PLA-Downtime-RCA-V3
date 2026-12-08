import * as fc from 'fast-check';
import {
  perStepCounterDelta,
  perStepIntegrateRate,
} from '../../../test/support/actuals-per-step-reference';
import { unionSeconds } from '../time/interval-algebra';
import {
  EngineSample,
  EngineSignal,
  QuantityResult,
  SampleQuality,
} from './actuals.types';
import { counterDelta } from './counter-delta';
import { formatDec, toDec, ZERO } from './decimal';
import { integrateRate } from './rate-integration';

const T0 = Date.UTC(2026, 10, 3, 2, 30, 0);
const at = (minutes: number) => new Date(T0 + minutes * 60_000);
const OBSERVED = new Set(['delta', 'reset', 'rollover', 'integral']);

/** Every figure a period reads from an engine result, at the 8-decimal scale. */
function figures(result: QuantityResult) {
  const sum = (basis: 'measured' | 'estimated') =>
    formatDec(
      result.segments
        .filter(
          (s) => OBSERVED.has(s.kind) && (s.basis ?? 'measured') === basis,
        )
        .reduce((total, s) => total.plus(toDec(s.quantity) ?? ZERO), ZERO),
    );
  const observed = result.segments
    .filter((s) => OBSERVED.has(s.kind))
    .map((s) => ({ start: new Date(s.from), end: new Date(s.to) }));
  return {
    quantity: result.quantity,
    qualityState: result.qualityState,
    coverage: result.coverage,
    measured: sum('measured'),
    estimated: sum('estimated'),
    observedSeconds: unionSeconds(observed),
    available: result.segments.some((s) => s.kind !== 'gap'),
    codes: [...new Set(result.exceptions.map((e) => e.code))].sort(),
    span: result.segments.length
      ? [
          result.segments[0].from,
          result.segments[result.segments.length - 1].to,
        ]
      : [],
  };
}

const sampleArb = fc.record({
  minute: fc.integer({ min: -30, max: 150 }),
  step: fc.integer({ min: 0, max: 40 }),
  quality: fc.constantFrom<SampleQuality>(
    'good',
    'good',
    'good',
    'uncertain',
    'bad',
  ),
});

/** Rising counter values with occasional drops (resets / rollovers), on a minute grid with repeats. */
function counterSamples(
  raw: Array<{ minute: number; step: number; quality: SampleQuality }>,
): EngineSample[] {
  let value = 900;
  return [...raw]
    .sort((a, b) => a.minute - b.minute)
    .map((r) => {
      value = r.step > 37 ? r.step : value + r.step / 4;
      return { at: at(r.minute), value: String(value), quality: r.quality };
    });
}

const counterArb = fc.record({
  interpolation: fc.constantFrom<'step' | 'linear'>('step', 'linear'),
  maxGapSeconds: fc.constantFrom(120, 600, 3600),
  resetPolicy: fc.constantFrom<'none' | 'detect_drop' | 'known_instant'>(
    'none',
    'detect_drop',
    'known_instant',
  ),
  acceptUncertain: fc.boolean(),
});

const windowArb = fc
  .tuple(fc.integer({ min: -10, max: 100 }), fc.integer({ min: 1, max: 60 }))
  .map(([from, length]) => ({ from: at(from), to: at(from + length) }));

describe('coalesced provenance keeps every figure (I08, ruling 8 Dec)', () => {
  it('counter: same quantity, coverage, measured, estimated and findings; never more entries', () => {
    fc.assert(
      fc.property(
        fc.array(sampleArb, { maxLength: 60 }),
        counterArb,
        windowArb,
        fc.array(fc.integer({ min: -30, max: 150 }), { maxLength: 4 }),
        (raw, config, window, resetMinutes) => {
          const signal: EngineSignal = {
            semanticType: 'counter',
            canonicalUom: 't',
            rolloverModulus: '1000',
            rateTimebase: 'h',
            ...config,
          };
          const samples = counterSamples(raw);
          // review 6: known_instant resets at arbitrary minutes (some on a reading, some between)
          const options = {
            resets: resetMinutes.map((m) => at(m + 0.5 * (m % 2))),
          };
          const before = perStepCounterDelta(samples, signal, window, options);
          const after = counterDelta(samples, signal, window, options);
          expect(figures(after)).toEqual(figures(before));
          expect(after.segments.length).toBeLessThanOrEqual(
            before.segments.length,
          );
          expect(after.exceptions.length).toBeLessThanOrEqual(
            before.exceptions.length,
          );
        },
      ),
      { numRuns: 400 },
    );
  });

  it('rate: same quantity, coverage, measured and findings; never more entries', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            minute: fc.integer({ min: -30, max: 150 }),
            value: fc.integer({ min: -5, max: 60 }),
            quality: sampleArb.map((s) => s.quality),
          }),
          { maxLength: 60 },
        ),
        counterArb,
        windowArb,
        (raw, config, window) => {
          const signal: EngineSignal = {
            semanticType: 'rate',
            canonicalUom: 't',
            rateTimebase: 'h',
            expectedMax: '50',
            interpolation: config.interpolation,
            maxGapSeconds: config.maxGapSeconds,
            acceptUncertain: config.acceptUncertain,
          };
          const samples = raw.map((r) => ({
            at: at(r.minute),
            value: String(r.value / 3),
            quality: r.quality,
          }));
          const before = perStepIntegrateRate(samples, signal, window);
          const after = integrateRate(samples, signal, window);
          expect(figures(after)).toEqual(figures(before));
          expect(after.segments.length).toBeLessThanOrEqual(
            before.segments.length,
          );
          expect(after.exceptions.length).toBeLessThanOrEqual(
            before.exceptions.length,
          );
        },
      ),
      { numRuns: 400 },
    );
  });

  it('a one-minute counter over a shift is one segment instead of 480', () => {
    const samples = Array.from({ length: 481 }, (_, i) => ({
      at: at(i),
      value: String(i * 0.125),
      quality: 'good' as const,
    }));
    const signal: EngineSignal = {
      semanticType: 'counter',
      interpolation: 'step',
      maxGapSeconds: 120,
      canonicalUom: 't',
    };
    const window = { from: at(0), to: at(480) };
    const before = perStepCounterDelta(samples, signal, window);
    const after = counterDelta(samples, signal, window);
    expect(before.segments).toHaveLength(480);
    expect(after.segments).toEqual([
      {
        from: at(0).toISOString(),
        to: at(480).toISOString(),
        kind: 'delta',
        quantity: '60',
        basis: 'measured',
      },
    ]);
    expect(figures(after)).toEqual(figures(before));
  });

  it('a run of bad-quality rate samples is one exception that counts its pieces', () => {
    const quality = (i: number): SampleQuality =>
      i >= 10 && i < 20 ? 'bad' : 'good';
    const samples = Array.from({ length: 31 }, (_, i) => ({
      at: at(i),
      value: '6',
      quality: quality(i),
    }));
    const signal: EngineSignal = {
      semanticType: 'rate',
      interpolation: 'step',
      maxGapSeconds: 120,
      rateTimebase: 'h',
      canonicalUom: 't',
    };
    const window = { from: at(0), to: at(30) };
    const before = perStepIntegrateRate(samples, signal, window);
    const after = integrateRate(samples, signal, window);
    expect(before.exceptions).toHaveLength(10);
    expect(after.exceptions).toEqual([
      {
        code: 'bad_quality',
        from: at(10).toISOString(),
        to: at(20).toISOString(),
        detail: { pieces: 10 },
      },
    ]);
    expect(after.segments.map((s) => s.kind)).toEqual([
      'integral',
      'excluded',
      'integral',
    ]);
    expect(figures(after)).toEqual(figures(before));
  });

  it('touching counter gaps are one gap exception with the uncounted delta summed', () => {
    const samples = [0, 10, 20, 30].map((m) => ({
      at: at(m),
      value: String(m),
      quality: 'good' as const,
    }));
    const signal: EngineSignal = {
      semanticType: 'counter',
      interpolation: 'step',
      maxGapSeconds: 300,
      canonicalUom: 't',
    };
    const window = { from: at(0), to: at(30) };
    const after = counterDelta(samples, signal, window);
    expect(after.exceptions).toEqual([
      {
        code: 'gap',
        from: at(0).toISOString(),
        to: at(30).toISOString(),
        detail: { uncountedDelta: '30', pieces: 3 },
      },
    ]);
    expect(figures(after)).toEqual(
      figures(perStepCounterDelta(samples, signal, window)),
    );
  });

  it('gap exceptions with a segment between them (a repeated reading) stay two exceptions (review 5)', () => {
    const samples = [0, 10, 10, 20].map((m, i) => ({
      at: at(m),
      value: String(i * 10),
      quality: 'good' as const,
    }));
    const signal: EngineSignal = {
      semanticType: 'counter',
      interpolation: 'step',
      maxGapSeconds: 300,
      canonicalUom: 't',
    };
    const window = { from: at(0), to: at(20) };
    const after = counterDelta(samples, signal, window);
    expect(after.segments.map((s) => s.kind)).toEqual(['gap', 'delta', 'gap']);
    expect(after.exceptions.map((e) => [e.code, e.from, e.to])).toEqual([
      ['gap', at(0).toISOString(), at(10).toISOString()],
      ['gap', at(10).toISOString(), at(20).toISOString()],
    ]);
    expect(figures(after)).toEqual(
      figures(perStepCounterDelta(samples, signal, window)),
    );
  });
});
