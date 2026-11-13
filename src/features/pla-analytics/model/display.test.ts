import { describe, expect, it } from 'vitest';
import { truncationText } from './display';

/** Page 15 ruling 16: the groups a limited loss table leaves out, said once in Top opportunities' words. */
describe('truncationText', () => {
  it('counts the groups left out with the right noun', () => {
    expect(truncationText(2)).toBe('2 smaller groups not listed; totals cover every group.');
    expect(truncationText(1)).toBe('1 smaller group not listed; totals cover every group.');
  });
});
