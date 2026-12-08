import { UNKNOWN_TIME_EXCLUDED_COHORT } from '../../domain/kpi/unknown-time';
import {
  UNKNOWN_DENOMINATOR,
  UNKNOWN_EXCLUDED,
  UNKNOWN_NUMERATOR,
  UNKNOWN_TIME_TERMS,
} from './unknown-time-sql';

describe('unknown time in report SQL (5.12, D08)', () => {
  const marked = `COALESCE(k."cohort" ? '${UNKNOWN_TIME_EXCLUDED_COHORT}', false)`;

  it('skips rows the engine already netted, NULL-safe (T12.3)', () => {
    expect(UNKNOWN_NUMERATOR).toContain(`NOT ${marked}`);
    expect(UNKNOWN_DENOMINATOR).toContain(`NOT ${marked}`);
  });

  it('keeps adding U to unknownExcluded for every row, marked or not (T12.2)', () => {
    expect(UNKNOWN_EXCLUDED).not.toContain('cohort');
  });

  it('counts U for the denominator-only metrics too, so performance and OEE of an all-unknown window say no_known_time, not no_scheduled_time (T12.2, P5 exit)', () => {
    expect(UNKNOWN_EXCLUDED).toContain('$11::kpi_metric[]');
    expect(UNKNOWN_EXCLUDED).toContain('$12::kpi_metric[]');
  });

  it('adjusts the OEE terms of older runs too: availability both terms, performance and OEE the denominator (S-d)', () => {
    expect(UNKNOWN_TIME_TERMS.numerator).toContain('availability');
    expect(UNKNOWN_TIME_TERMS.numerator).not.toContain('performance');
    expect(UNKNOWN_TIME_TERMS.denominator).toEqual(
      expect.arrayContaining(['availability', 'performance', 'oee']),
    );
  });
});
