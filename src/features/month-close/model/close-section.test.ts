import { describe, expect, it } from 'vitest';
import { sectionSearch } from './close-section';

describe('month close section links (page 37 ruling 3)', () => {
  const params = new URLSearchParams('month=1405-07&unit=u1&problem=stale_submission&source=review&section=overview');

  it('a section link keeps month, unit, problem and source', () => {
    const search = new URLSearchParams(sectionSearch(params, 'periods').slice(1));
    expect(search.get('section')).toBe('periods');
    expect(search.get('month')).toBe('1405-07');
    expect(search.get('unit')).toBe('u1');
    expect(search.get('problem')).toBe('stale_submission');
    expect(search.get('source')).toBe('review');
  });
});
