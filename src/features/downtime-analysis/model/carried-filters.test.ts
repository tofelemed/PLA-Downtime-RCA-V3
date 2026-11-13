import { describe, expect, it } from 'vitest';
import { parseFilters } from './downtime-filters';
import { notAppliedKinds, notAppliedText } from './carried-filters';

const filtersOf = (search: string) => parseFilters(new URLSearchParams(`from=2026-10-11T09:23:00.000Z&to=2026-11-10T09:23:00.000Z&${search}`), 0);
const LIST_END = ' carried from another page. It lists every stop of the units, window and schedule class.';
const TIMELINE_END = ' carried from another page. It draws every stop of the units and window, in every class.';

describe('carried filters a stop view does not apply (ruling 6)', () => {
  it('list ignores products, shifts, crews and micro-stops, each named', () => {
    const cases: Array<[string, string[], string]> = [
      ['products=p1', ['products'], 'the product choice'],
      ['shifts=Day', ['shifts'], 'the shift choice'],
      ['crews=c1', ['crews'], 'the crew choice'],
      ['micro=1', ['micro'], '“Include micro-stops”'],
      ['products=p1&shifts=Day', ['products', 'shifts'], 'the product and shift choices'],
      ['products=p1&shifts=Day&crews=c1&micro=1', ['products', 'shifts', 'crews', 'micro'], 'the product, shift and crew choices and “Include micro-stops”'],
    ];
    for (const [search, kinds, words] of cases) {
      const found = notAppliedKinds(filtersOf(search), 'list');
      expect(found).toEqual(kinds);
      expect(notAppliedText(found, 'list')).toBe(`Not applied to this list: ${words}${LIST_END}`);
    }
  });

  it('the schedule class applies to the list', () => {
    expect(notAppliedKinds(filtersOf('class=planned'), 'list')).toEqual([]);
  });

  it('the timeline also ignores the schedule class', () => {
    const kinds = notAppliedKinds(filtersOf('class=planned'), 'timeline');
    expect(kinds).toEqual(['class']);
    expect(notAppliedText(kinds, 'timeline')).toBe(`Not applied to the timeline: the schedule class${TIMELINE_END}`);
    const all = notAppliedKinds(filtersOf('products=p1&micro=1&class=external'), 'timeline');
    expect(notAppliedText(all, 'timeline')).toBe(`Not applied to the timeline: the product choice, “Include micro-stops” and the schedule class${TIMELINE_END}`);
  });

  it('nothing carried: no kind, no text', () => {
    expect(notAppliedKinds(filtersOf(''), 'list')).toEqual([]);
    expect(notAppliedText([], 'list')).toBeNull();
    expect(notAppliedText([], 'timeline')).toBeNull();
  });
});

const RELIABILITY_END = ' carried from another page. They cover every failure and all run time of the units and window.';

/** Page 17 ruling 3: Reliability takes units, window and revision only; every other carried choice is named. */
describe('carried filters the reliability figures do not apply (page 17 ruling 3)', () => {
  it('reliability view', () => {
    expect(notAppliedKinds(filtersOf('class=planned'), 'reliability')).toEqual(['class']);
    expect(notAppliedKinds(filtersOf('micro=1'), 'reliability')).toEqual(['micro']);
    const all = notAppliedKinds(filtersOf('products=p1&shifts=Day&crews=c1&micro=1&class=unplanned'), 'reliability');
    expect(all).toEqual(['products', 'shifts', 'crews', 'micro', 'class']);
    expect(notAppliedText(all, 'reliability')).toBe(
      `Not applied to these figures: the product, shift and crew choices, “Include micro-stops” and the schedule class${RELIABILITY_END}`,
    );
    expect(notAppliedText(notAppliedKinds(filtersOf('products=p1&shifts=Day'), 'reliability'), 'reliability')).toBe(
      `Not applied to these figures: the product and shift choices${RELIABILITY_END}`,
    );
  });

  it('nothing carried: no kind, no text', () => {
    expect(notAppliedKinds(filtersOf(''), 'reliability')).toEqual([]);
    expect(notAppliedText([], 'reliability')).toBeNull();
  });
});
