import { WEEK_STEPS } from './week-steps';

const position = (name: string) =>
  WEEK_STEPS.findIndex(([step]) => step === name);

describe('test-week step order', () => {
  it('records the lots before the recalculation, so the approved off-grade lot reaches the actuals the run and the approval use (P4 follow-up 3)', () => {
    expect(position('lots')).toBeGreaterThanOrEqual(0);
    expect(position('lots')).toBeLessThan(position('recalculation'));
    expect(position('recalculation')).toBeLessThan(
      position('submit and approve'),
    );
  });
});
