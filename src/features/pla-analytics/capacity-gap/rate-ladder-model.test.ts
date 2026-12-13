import { describe, expect, it } from 'vitest';
import type { CapacityGapRowView, CapacityKindView } from '@/api/v2/types/capacity-gap';
import { ladderOf, notDrawnText, profileOptionLabel } from './rate-ladder-model';

const kind = (value: string | null, timebase: CapacityKindView['timebase'] = 'h'): CapacityKindView => ({
  value,
  uom: value === null ? null : 't',
  timebase: value === null ? null : timebase,
  rateVersionId: null,
  version: null,
  effectiveFrom: null,
  effectiveTo: null,
});

const ROW: CapacityGapRowView = {
  profileId: 'p1',
  profileVersion: 1,
  unitId: 'u1',
  unitName: 'Reactor 1',
  productId: 'pr1',
  productName: 'HDPE-A',
  operatingMode: 'normal',
  quantityUom: 't',
  rates: { nameplate: kind('30'), demonstrated: kind('29'), sustained: kind('28'), planning: kind('28.5'), budget: kind(null), forecast: kind('20') },
  gaps: [
    { upper: 'nameplate', lower: 'demonstrated', gap: '1', ratio: '0.0333', reason: null },
    { upper: 'demonstrated', lower: 'sustained', gap: '1', ratio: '0.0344', reason: null },
    { upper: 'sustained', lower: 'planning', gap: '-0.5', ratio: '-0.0178', reason: null },
  ],
  ratios: [
    { numerator: 'sustained', denominator: 'nameplate', ratio: '0.9333', reason: null },
    { numerator: 'planning', denominator: 'sustained', ratio: '1.0178', reason: null },
  ],
};

const FORMAT = { decimal: (value: string) => value, percent: (ratio: string) => `${ratio}%` };

describe('rate ladder model (owner 13 Dec 2026)', () => {
  it('each set chain rate from zero, the server step after it as a floating bar between the two rates', () => {
    const ladder = ladderOf(ROW, FORMAT);
    expect(ladder.unit).toBe('t/h');
    expect(ladder.points.map((point) => [point.key, point.tone, point.range, point.label])).toEqual([
      ['nameplate', 'rate', [0, 30], '30'],
      ['nameplate-demonstrated', 'gap', [29, 30], '1'],
      ['demonstrated', 'rate', [0, 29], '29'],
      ['demonstrated-sustained', 'gap', [28, 29], '1'],
      ['sustained', 'rate', [0, 28], '28'],
      ['sustained-planning', 'over', [28, 28.5], '-0.5'],
      ['planning', 'rate', [0, 28.5], '28.5'],
    ]);
    expect(ladder.points.filter((point) => point.tone !== 'rate').every((point) => point.tick === '')).toBe(true);
    expect(ladder.points[1].hover).toBe('Nameplate − Demonstrated: 1 t/h · 0.0333% of Nameplate');
    expect(ladder.notDrawn).toEqual([]);
  });

  it('a kind in another unit stays off the axis, with no step to it; it is named once', () => {
    const row = { ...ROW, rates: { ...ROW.rates, sustained: kind('600', 'd') }, gaps: [ROW.gaps[0], { ...ROW.gaps[1], gap: null, ratio: null, reason: 'timebase_mismatch' as const }, { ...ROW.gaps[2], gap: null, ratio: null, reason: 'timebase_mismatch' as const }] };
    const ladder = ladderOf(row, FORMAT);
    expect(ladder.points.map((point) => point.key)).toEqual(['nameplate', 'nameplate-demonstrated', 'demonstrated', 'planning']);
    expect(ladder.notDrawn).toEqual(['sustained']);
    expect(notDrawnText(ladder.notDrawn)).toBe('Different unit, not drawn: Sustained');
    expect(notDrawnText([])).toBeNull();
  });

  it('a kind not set draws nothing and nothing is inferred for it', () => {
    const row = { ...ROW, rates: { ...ROW.rates, demonstrated: kind(null) }, gaps: [{ ...ROW.gaps[0], gap: null, ratio: null, reason: 'not_set' as const }, { ...ROW.gaps[1], gap: null, ratio: null, reason: 'not_set' as const }, ROW.gaps[2]] };
    expect(ladderOf(row, FORMAT).points.map((point) => point.key)).toEqual(['nameplate', 'sustained', 'sustained-planning', 'planning']);
  });

  it('the picker names the unit only while the scope holds several', () => {
    expect(profileOptionLabel(ROW, false)).toBe('HDPE-A');
    expect(profileOptionLabel({ ...ROW, operatingMode: 'startup' }, true)).toBe('HDPE-A (Startup) · Reactor 1');
  });
});
