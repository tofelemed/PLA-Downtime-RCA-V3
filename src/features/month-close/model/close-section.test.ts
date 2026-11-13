import { describe, expect, it } from 'vitest';
import { nextSectionOf, sectionSearch } from './close-section';

describe('month close section links (page 37 rulings 3, 5)', () => {
  const params = new URLSearchParams('month=1405-07&unit=u1&problem=stale_submission&source=review&section=overview');

  it('a section link keeps month, unit, problem and source', () => {
    const search = new URLSearchParams(sectionSearch(params, 'periods').slice(1));
    expect(search.get('section')).toBe('periods');
    expect(search.get('month')).toBe('1405-07');
    expect(search.get('unit')).toBe('u1');
    expect(search.get('problem')).toBe('stale_submission');
    expect(search.get('source')).toBe('review');
  });

  it.each([
    ['overview', 'Periods'],
    ['periods', 'Days'],
    ['days', 'Proposals'],
    ['proposals', 'Exceptions'],
    ['exceptions', 'History'],
  ] as const)('the section after %s is %s', (section, label) => {
    const next = nextSectionOf(section, params);
    expect(next?.label).toBe(label);
    expect(next?.to.search).toContain(`section=${label.toLowerCase()}`);
    expect(next?.to.search).toContain('month=1405-07');
  });

  it('History has no next section', () => {
    expect(nextSectionOf('history', params)).toBeUndefined();
  });
});
