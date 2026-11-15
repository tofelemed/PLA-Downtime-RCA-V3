import { describe, expect, it } from 'vitest';
import { cappedMonthCloseFixture, monthCloseFixture } from '../month-close-test-fixtures';
import { closeBlockedReason, closeBlockersOf, closeHeadline, emptyListLine, periodsCaption, uncoveredSentence } from './close-blockers';

describe('month close blockers (QA re-test N1, Aban future month)', () => {
  it('a settled, ended month has no blocker', () => {
    const view = monthCloseFixture();
    expect(closeBlockersOf(view)).toEqual([]);
    expect(closeHeadline(view)).toBe('Prerequisites met.');
    expect(closeBlockedReason(view)).toBeNull();
  });

  it('every count settled but the month not ended: waiting, not "need attention"', () => {
    const view = monthCloseFixture();
    view.prerequisites = { ...view.prerequisites, met: false, monthEnded: false };
    expect(closeBlockersOf(view)).toEqual(['not-ended']);
    expect(closeHeadline(view)).toBe('Prerequisites met — waiting for the month to end.');
    expect(closeBlockedReason(view)).toBe('Month not ended yet.');
  });

  it('a month that has not started says so', () => {
    const view = monthCloseFixture();
    view.prerequisites = { ...view.prerequisites, met: false, monthEnded: false, monthStarted: false, periods: 0, approved: 0, days: 0, certifiedDays: 0, uncertifiedDayCount: 0 };
    expect(closeHeadline(view)).toBe('This month has not started yet.');
    expect(closeBlockedReason(view)).toBe('This month has not started yet.');
  });

  it('real blockers still need attention', () => {
    const view = cappedMonthCloseFixture();
    expect(closeBlockersOf(view)).toEqual(['pending-periods', 'uncertified-days', 'open-proposals']);
    expect(closeHeadline(view)).toBe('Prerequisites need attention.');
    expect(closeBlockedReason(view)).toBe('Resolve the blocking prerequisites shown above before closing the quantities.');
  });

  it('policy-exempt counts are not blockers', () => {
    const view = cappedMonthCloseFixture();
    view.policy = { ...view.policy, requireCertifiedDays: false, blockOnOpenProposals: false };
    view.prerequisites = { ...view.prerequisites, pendingCount: 0 };
    expect(closeBlockersOf(view)).toEqual([]);
  });

  it('the not-ended reason names the month end when the time is given (page 37 ruling 14)', () => {
    const view = monthCloseFixture();
    view.prerequisites = { ...view.prerequisites, met: false, monthEnded: false };
    expect(closeBlockedReason(view, '1 Nov 00:00')).toBe('The month ends 1 Nov 00:00.');
    expect(closeBlockedReason(view)).toBe('Month not ended yet.');
  });
});

describe('what the close leaves out (page 37 Ask 1, ruling 27; UI review 37.1: an approved plan or declared target, D21)', () => {
  it('the Periods caption says why no period is counted', () => {
    const view = monthCloseFixture();
    expect(periodsCaption(view)).toBe('90 of 90 approved');
    view.prerequisites = { ...view.prerequisites, periods: 0, approved: 0, uncoveredDayCount: 30 };
    expect(periodsCaption(view)).toBe('No period has an approved plan or declared target');
    view.prerequisites = { ...view.prerequisites, uncoveredDayCount: 0 };
    expect(periodsCaption(view)).toBe('');
  });

  it('the confirmations name the days left out', () => {
    expect(uncoveredSentence(27)).toBe('27 production days have no approved plan or declared target and are not part of this close.');
    expect(uncoveredSentence(1)).toBe('1 production day has no approved plan or declared target and is not part of this close.');
  });

  it('the empty lists say why they are empty', () => {
    const view = monthCloseFixture();
    expect(emptyListLine(view, 'periods')).toBe('Every period of the month is approved.');
    expect(emptyListLine(view, 'days')).toBe('Every production day is certified.');
    view.prerequisites = { ...view.prerequisites, uncoveredDayCount: 2 };
    expect(emptyListLine(view, 'periods')).toBe('Every period with an approved plan or declared target is approved.');
    expect(emptyListLine(view, 'days')).toBe('Every production day with an approved plan or declared target is certified.');
    view.prerequisites = { ...view.prerequisites, periods: 0, approved: 0, days: 0, certifiedDays: 0, uncertifiedDayCount: 0, uncoveredDayCount: 30 };
    expect(emptyListLine(view, 'periods')).toBe('No period of this month has an approved plan or declared target, so none is counted here.');
    expect(emptyListLine(view, 'days')).toBe('No production day of this month has an approved plan or declared target, so none is counted here.');
  });
});
