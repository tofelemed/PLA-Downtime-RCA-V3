import { FailureSpan } from './reliability';
import {
  at,
  event,
  HOUR,
  input,
  period,
  run,
  str,
} from '../../../test/fixtures/support/period-kpi-world';

describe('KPI07 / KPI08 reliability', () => {
  const failure = (
    id: string,
    from: number,
    to: number | null,
    extra: Partial<FailureSpan> = {},
  ): FailureSpan => ({
    occurrenceId: id,
    assetId: 'pump',
    start: at(from),
    end: to === null ? null : at(to),
    source: 'unplanned_stop_with_failure_code',
    repairStart: null,
    repairEnd: null,
    ...extra,
  });

  it('zero failures → mtbf null with the exposure and count kept', () => {
    const all = run(input({ events: [event('s', 0, HOUR)] }));
    expect(period(all, 'mtbf')).toMatchObject({
      value: null,
      reason: 'no_failures',
      quality: 'unavailable',
    });
    expect(str(period(all, 'mtbf').numerator)).toBe(String(7 * HOUR));
    expect(str(period(all, 'mtbf').denominator)).toBe('0');
  });

  it('no repair evidence → mean downtime to restore populated, mttr null', () => {
    const all = run(input(), [
      failure('f1', 600, 1800),
      failure('f2', 3600, null),
    ]);
    expect(str(period(all, 'mtbf').value)).toBe(String((8 * HOUR) / 2));
    const mdtr = period(all, 'mean_downtime_to_restore');
    expect(str(mdtr.value)).toBe('1200');
    expect(mdtr.cohort).toMatchObject({
      label: 'mean downtime to restore',
      openCensored: 1,
    });
    expect(period(all, 'mttr')).toMatchObject({
      value: null,
      reason: 'repair_evidence_missing',
    });
    const asset = all.find(
      (k) => k.metric === 'mtbf' && k.scope.assetId === 'pump',
    );
    expect(str(asset?.denominator ?? null)).toBe('2');
  });

  it('repair evidence gives MTTR; micro failures and duplicate work orders do not count', () => {
    const repaired = failure('f1', 600, 1800, {
      repairStart: at(900),
      repairEnd: at(1500),
    });
    const micro = failure('f2', 2000, 2030);
    const order = failure('wo', 700, 5000, { source: 'failure_work_order' });
    const all = run(input(), [repaired, micro, order]);
    expect(str(period(all, 'mttr').value)).toBe('600');
    expect(str(period(all, 'mtbf').denominator)).toBe('1');
  });
});
