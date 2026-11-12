import { describe, expect, it } from 'vitest';
import type { AnalyticsResponse } from '@/api/v2/types/envelopes';
import type { ScopeWaterfallView } from '@/api/v2/types/pla-analytics';
import { incompleteText } from './waterfall-incomplete';

type Excluded = ScopeWaterfallView['excluded'];

const response = (excluded: Excluded, ratio = 1, missingCount = 0) =>
  ({ coverage: { ratio }, dataQuality: { missingCount }, data: { excluded } }) as unknown as AnalyticsResponse<ScopeWaterfallView>;

const part = (reason: string) => ({ periodId: 'p', sliceId: 's', reason });
const period = (reason = 'no_calculation_run') => ({ periodId: 'p', sliceId: null, reason });

describe('the overview incomplete note in reader words (UI review X10)', () => {
  it('counts product parts of periods, never "slices"', () => {
    const text = incompleteText(response([part('capacity_not_applicable'), part('capacity_not_applicable')]), false, 'latin');
    expect(text).toBe('2 product parts of periods left out (capacity not applicable)');
    expect(incompleteText(response([part('not_computable')]), false, 'latin')).toBe('1 product part of a period left out (not computable)');
  });

  it('a whole period left out (no calculation run) is counted as a period', () => {
    expect(incompleteText(response([period()]), false, 'latin')).toBe('1 period left out (no calculation run)');
    expect(incompleteText(response([period(), period(), part('capacity_not_applicable')]), false, 'latin')).toBe('2 periods and 1 product part of a period left out (no calculation run, capacity not applicable)');
  });

  it('keeps the coverage clause first and says nothing when nothing is missing', () => {
    expect(incompleteText(response([period()], 0.98, 1), false, 'latin')).toBe('98 % of periods calculated; 1 period left out (no calculation run)');
    expect(incompleteText(response([]), false, 'latin')).toBeNull();
    expect(incompleteText(response([period()]), false, 'latin')).not.toMatch(/slice/i);
  });
});
