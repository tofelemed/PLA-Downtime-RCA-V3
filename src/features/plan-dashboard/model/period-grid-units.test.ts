import { describe, expect, it } from 'vitest';
import type { PeriodSummaryView } from '@/api/v2/types/period-overview';
import { figureText, sharedUom } from './period-grid-units';

const row = (plan: Record<string, unknown> | null) => ({ plan }) as unknown as PeriodSummaryView;
const figures = (uom: string | null) => row({ uom, target: '224', actual: '189', gap: '35', attributed: '35', residual: '0' });

/** Page 9 ruling 11: the unit in the column headings while every row of the page has one unit. */
describe('period grid units', () => {
  it('one unit on every row with figures is the headings\' unit', () => {
    expect(sharedUom([figures('t'), figures('t')])).toBe('t');
  });

  it('two units, or a row with figures but no unit, keep the unit in each cell', () => {
    expect(sharedUom([figures('t'), figures('kg')])).toBeNull();
    expect(sharedUom([figures('t'), figures(null)])).toBeNull();
  });

  it('rows without figures are ignored; no rows or none with figures give no heading unit', () => {
    const empty = row({ uom: null, target: null, actual: null, gap: null, attributed: null, residual: null });
    expect(sharedUom([figures('t'), row(null), empty])).toBe('t');
    expect(sharedUom([row(null), empty])).toBeNull();
    expect(sharedUom([])).toBeNull();
  });

  it('a figure carries its unit only when the heading does not', () => {
    expect(figureText('224', 't', 'latin')).toBe('224.00 t');
    expect(figureText('224', null, 'latin')).toBe('224.00');
    expect(figureText(null, 't', 'latin')).toBe('—');
    expect(figureText('-1.5', undefined, 'latin')).toBe('-1.50');
  });
});
