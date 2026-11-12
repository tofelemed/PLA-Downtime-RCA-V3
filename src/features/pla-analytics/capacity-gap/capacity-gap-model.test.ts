import { describe, expect, it } from 'vitest';
import type { CapacityGapRowView, CapacityKindView } from '@/api/v2/types/capacity-gap';
import { profileLink } from '../model/links';
import { capacityGapQueryOf, derivedReasonText, inForceText, parseCapacityFilters, productLabel, rateUnit, RATIO_HEADINGS, showUnitColumn, STEP_HEADINGS, stepUnit, unsetKinds } from './capacity-gap-model';

const kind = (value: string | null, timebase: CapacityKindView['timebase'] = 'h'): CapacityKindView => ({
  value,
  uom: value === null ? null : 't',
  timebase: value === null ? null : timebase,
  rateVersionId: value === null ? null : `r-${value}`,
  version: value === null ? null : 1,
  effectiveFrom: value === null ? null : '2026-10-01T00:00:00.000Z',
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
  rates: { nameplate: kind('150'), demonstrated: kind('132.123456789'), sustained: kind('120', 'd'), planning: kind(null), budget: kind(null), forecast: kind('100') },
  gaps: [
    { upper: 'nameplate', lower: 'demonstrated', gap: '17.876543211', ratio: '0.11917695', reason: null },
    { upper: 'demonstrated', lower: 'sustained', gap: null, ratio: null, reason: 'timebase_mismatch' },
    { upper: 'sustained', lower: 'planning', gap: null, ratio: null, reason: 'not_set' },
  ],
  ratios: [
    { numerator: 'sustained', denominator: 'nameplate', ratio: null, reason: 'timebase_mismatch' },
    { numerator: 'planning', denominator: 'sustained', ratio: null, reason: 'not_set' },
  ],
};

describe('capacity gap model (page 8)', () => {
  it('rate unit uses the profile page format', () => {
    expect(rateUnit(kind('150'))).toBe('t/h');
    expect(rateUnit(kind('150', 'd'))).toBe('t/d');
    expect(rateUnit(kind(null))).toBeNull();
  });

  it("a step is in its upper kind's unit", () => {
    expect(stepUnit(ROW, ROW.gaps[0])).toBe('t/h');
    expect(stepUnit(ROW, ROW.gaps[2])).toBe('t/d');
  });

  it('derived cells: not set reads —, other reasons in words', () => {
    expect(derivedReasonText('not_set')).toBe('—');
    expect(derivedReasonText(null)).toBe('—');
    expect(derivedReasonText('timebase_mismatch')).toBe('different timebases (not converted)');
    expect(derivedReasonText('uom_mismatch')).toBe('different units (not converted)');
    expect(derivedReasonText('zero_base')).toBe('zero base');
  });

  it('product names its mode by its label', () => {
    expect(productLabel({ ...ROW, operatingMode: 'startup' })).toBe('HDPE-A (Startup)');
    expect(productLabel({ ...ROW, operatingMode: 'reduced_rate' })).toBe('HDPE-A (Reduced rate)');
    expect(productLabel(ROW)).toBe('HDPE-A');
  });

  it('unit column only when the scope can hold several units', () => {
    expect(showUnitColumn(['u1'], 3)).toBe(false);
    expect(showUnitColumn([], 1)).toBe(false);
    expect(showUnitColumn([], 3)).toBe(true);
    expect(showUnitColumn(['u1', 'u2'], 3)).toBe(true);
  });

  it('in-force sentence in the plant zone with the year', () => {
    expect(inForceText('2026-10-19T08:00:00.000Z', { timeZone: 'Asia/Tehran' })).toBe('Approved rates in force at 19 Oct 2026 11:30');
    expect(inForceText('2026-10-19T08:00:00.000Z', { timeZone: 'Asia/Tehran', digits: 'persian' })).toBe('Approved rates in force at ۱۹ Oct ۲۰۲۶ ۱۱:۳۰');
  });

  it('step and ratio headings: the sign ends the first line, the step names its whole', () => {
    expect(STEP_HEADINGS.map((step) => [step.upper, step.lower, step.lines, step.whole, step.label])).toEqual([
      ['nameplate', 'demonstrated', ['Nameplate −', 'Demonstrated'], '% of Nameplate', 'Nameplate − Demonstrated'],
      ['demonstrated', 'sustained', ['Demonstrated −', 'Sustained'], '% of Demonstrated', 'Demonstrated − Sustained'],
      ['sustained', 'planning', ['Sustained −', 'Planning'], '% of Sustained', 'Sustained − Planning'],
    ]);
    expect(RATIO_HEADINGS.map((ratio) => [ratio.numerator, ratio.denominator, ratio.lines, ratio.label])).toEqual([
      ['sustained', 'nameplate', ['Sustained ÷', 'Nameplate'], 'Sustained ÷ Nameplate'],
      ['planning', 'sustained', ['Planning ÷', 'Sustained'], 'Planning ÷ Sustained'],
    ]);
  });

  it('profile link', () => {
    expect(profileLink('p1')).toBe('/planning/profiles/p1');
    expect(profileLink('a/b')).toBe('/planning/profiles/a%2Fb');
  });

  it('asks for "now" when no date is chosen and ignores a malformed one', () => {
    const filters = parseCapacityFilters(new URLSearchParams('asOf=19-10-2026'));
    expect(filters.asOf).toBe('');
    expect(capacityGapQueryOf([], filters, 'Asia/Tehran')).toEqual({});
  });

  it('kinds not set on any row shown, in chain order then the references; a kind returns once a row has it (UI review 8.1)', () => {
    expect(unsetKinds([ROW])).toEqual(['planning', 'budget']);
    const planned = { ...ROW, profileId: 'p2', rates: { ...ROW.rates, planning: kind('110') } };
    expect(unsetKinds([ROW, planned])).toEqual(['budget']);
    expect(unsetKinds([])).toEqual([]);
  });
});
