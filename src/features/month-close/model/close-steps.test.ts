import { describe, expect, it } from 'vitest';
import type { MonthCloseState } from '@/api/v2/types/month-close';
import { monthCloseFixture } from '../month-close-test-fixtures';
import { onlySteps, primaryStepOf, stepsOf } from './close-steps';

const ALL = { canCloseMonthQuantities: true, canReviewMonthMateriality: true, canSignOffMonth: true, canReopenMonth: true };
const CLOSER = { ...ALL, canReviewMonthMateriality: false, canSignOffMonth: false };
const FINANCE = { ...ALL, canCloseMonthQuantities: false, canReviewMonthMateriality: false };

function viewIn(state: MonthCloseState, needsReview = false) {
  const view = monthCloseFixture();
  view.state = state;
  view.signOffs = { ...view.signOffs, materialityRequired: needsReview };
  return view;
}

describe('the one primary month close step (page 37 ruling 13)', () => {
  it('an open month with every prerequisite met: Close quantities for a closer', () => {
    const view = viewIn('open');
    expect(primaryStepOf(view, stepsOf(view, CLOSER), false)).toBe('close');
    expect(primaryStepOf(view, stepsOf(view, ALL), false)).toBe('close');
  });

  it('an open month not ready to close has no primary', () => {
    const view = viewIn('open');
    view.prerequisites = { ...view.prerequisites, met: false, monthEnded: false };
    expect(primaryStepOf(view, stepsOf(view, ALL), false)).toBeNull();
    expect(primaryStepOf(view, stepsOf(view, FINANCE), false)).toBeNull();
  });

  it('closed quantities with a review needed: Review materiality', () => {
    const view = viewIn('quantities_closed', true);
    expect(primaryStepOf(view, stepsOf(view, ALL), false)).toBe('review');
  });

  it('closed quantities: Finance sign-off, unless the signer closed them', () => {
    const view = viewIn('quantities_closed');
    expect(primaryStepOf(view, stepsOf(view, FINANCE), false)).toBe('signOff');
    expect(primaryStepOf(view, stepsOf(view, FINANCE), true)).toBeNull();
  });

  it.each<MonthCloseState>(['finance_signed_off', 'locked'])('%s: the lock and the reopen are never primary', (state) => {
    const view = viewIn(state);
    expect(primaryStepOf(view, stepsOf(view, ALL), false)).toBeNull();
  });

  it('onlySteps keeps the one step an embedding page offers', () => {
    const view = viewIn('finance_signed_off');
    const steps = onlySteps(stepsOf(view, ALL), ['lock']);
    expect(steps).toMatchObject({ close: false, review: false, signOff: false, lock: true, reopen: false });
  });
});
