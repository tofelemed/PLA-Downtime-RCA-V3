import { describe, expect, it } from 'vitest';
import { gridFilterSummary } from './grid-filter-labels';

const asIs = (date: string) => date;

/** UI review 9.8: the phone button of the grid's filters reads them in their options' words. */
describe('grid filter summary', () => {
  it('reads the unfiltered grid by its first options', () => {
    expect(gridFilterSummary({ workflow: '', residual: '', view: 'current', date: '' }, asIs)).toBe('All workflow states · All Unaccounted states · Current revision');
  });

  it('names the chosen options and the date', () => {
    expect(gridFilterSummary({ workflow: 'stale', residual: 'above', view: 'approved', date: '2026-10-17' }, () => '17 Oct 2026')).toBe(
      'In review (inputs changed) · Above tolerance · Approved revision only · Go to date 17 Oct 2026',
    );
  });
});
