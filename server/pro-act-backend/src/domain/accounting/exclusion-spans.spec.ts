import {
  DAY_WIN,
  hdpeShift,
  stop,
  sumKind,
} from '../../../test/fixtures/support/hdpe-engine';
import { computePeriodAccounting } from './period-accounting';

/** T04 (5.9): a period's exclusion follows the calendar's schedule spans, never the stored period flag. */
describe('exclusion from the schedule spans only (T04)', () => {
  it('a stale periodExcluded no longer excludes a period whose spans are scheduled (T04)', () => {
    const r = computePeriodAccounting({
      ...hdpeShift({ events: [stop('S', '08:00', '10:00')] }),
      periodExcluded: true,
      periodExclusionKind: 'holiday',
    });
    expect(sumKind(r, 'plan', 'availability')).toBe('56.00000000');
  });

  it('an excluded span over the whole shift excludes it, whatever the stored flag says', () => {
    const r = computePeriodAccounting({
      ...hdpeShift({ events: [stop('S', '08:00', '10:00')] }),
      periodExcluded: false,
      schedule: [{ ...DAY_WIN, excluded: true, exclusionKind: 'holiday' }],
    });
    expect(sumKind(r, 'plan', 'availability')).toBe('0.00000000');
    expect(sumKind(r, 'capacity', 'schedule_exclusion')).toBe('336.00000000');
  });
});
