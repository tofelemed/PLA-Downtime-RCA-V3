import { describe, expect, it } from 'vitest';
import { entryStateOf } from './period-entry-state';

describe('the period page’s navigation state a form carries (pages 11, 12)', () => {
  it('keeps only the event origin and the grid filters', () => {
    expect(entryStateOf({ listSearch: '/events/e1', gridSearch: '?residual=above', other: 1 })).toEqual({ listSearch: '/events/e1', gridSearch: '?residual=above' });
    expect(entryStateOf({ gridSearch: '?residual=above' })).toEqual({ gridSearch: '?residual=above' });
  });

  it('is undefined without either', () => {
    expect(entryStateOf(null)).toBeUndefined();
    expect(entryStateOf({ listSearch: 3 })).toBeUndefined();
    expect(entryStateOf('text')).toBeUndefined();
  });
});
