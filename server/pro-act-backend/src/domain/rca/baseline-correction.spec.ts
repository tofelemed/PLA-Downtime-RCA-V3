import { withDecision, withProposal } from './baseline-correction';
import {
  ActionBaseline,
  approvedCorrection,
  BaselineCorrection,
  correctionInForce,
} from './rca-verification';

const COUNTED: ActionBaseline = {
  metric: 'recurrences',
  windowDays: 90,
  value: '6',
  declared: false,
  correction: null,
};

const propose = (baseline: ActionBaseline, value: string, day: string) =>
  withProposal(baseline, {
    value,
    reason: 'one of the stops was recorded twice',
    proposedBy: 'farid',
    at: new Date(`${day}T08:00:00.000Z`),
  });

const decide = (baseline: ActionBaseline, approve: boolean, day: string) =>
  withDecision(baseline, {
    approve,
    decidedBy: 'reza',
    note: approve ? null : 'the second stop is a separate trip',
    at: new Date(`${day}T09:00:00.000Z`),
  });

/** Counted 6, corrected to 4 and approved on 10 Nov. */
const approvedFour = () =>
  decide(propose(COUNTED, '4', '2026-11-10'), true, '2026-11-10');

describe('baseline corrections: an approved correction stays in force until replaced (owner, 14 Nov 2026)', () => {
  it('a first proposal waits for a decision; the counted value stays in force', () => {
    const proposed = propose(COUNTED, '4', '2026-11-10');
    expect(proposed.correction).toMatchObject({
      value: '4',
      status: 'pending',
      proposedBy: 'farid',
      proposedAt: '2026-11-10T08:00:00.000Z',
      decidedBy: null,
      decidedAt: null,
    });
    expect(proposed.approvedCorrection).toBeNull();
    expect(correctionInForce(proposed)).toBeNull();
    expect(approvedCorrection(proposed)).toBeNull();
  });

  it('approving puts the correction in force and keeps it apart from later proposals', () => {
    const approved = approvedFour();
    expect(approved.correction).toMatchObject({
      value: '4',
      status: 'approved',
      decidedBy: 'reza',
      decidedAt: '2026-11-10T09:00:00.000Z',
    });
    expect(approved.approvedCorrection).toEqual(approved.correction);
    expect(approvedCorrection(approved)).toBe('4');
  });

  it('proposing a new correction keeps the approved 4 in force while the new one waits', () => {
    const waiting = propose(approvedFour(), '3', '2026-11-12');
    expect(waiting.correction).toMatchObject({ value: '3', status: 'pending' });
    expect(waiting.approvedCorrection).toMatchObject({
      value: '4',
      status: 'approved',
      decidedAt: '2026-11-10T09:00:00.000Z',
    });
    expect(approvedCorrection(waiting)).toBe('4');
  });

  it('approving the new correction replaces the approved one', () => {
    const replaced = decide(
      propose(approvedFour(), '3', '2026-11-12'),
      true,
      '2026-11-13',
    );
    expect(replaced.approvedCorrection).toMatchObject({
      value: '3',
      status: 'approved',
      decidedAt: '2026-11-13T09:00:00.000Z',
    });
    expect(replaced.approvedCorrection).toEqual(replaced.correction);
    expect(approvedCorrection(replaced)).toBe('3');
  });

  it('rejecting the new correction leaves the approved 4 in force', () => {
    const rejected = decide(
      propose(approvedFour(), '3', '2026-11-12'),
      false,
      '2026-11-13',
    );
    expect(rejected.correction).toMatchObject({
      value: '3',
      status: 'rejected',
      note: 'the second stop is a separate trip',
    });
    expect(rejected.approvedCorrection).toMatchObject({
      value: '4',
      status: 'approved',
    });
    expect(approvedCorrection(rejected)).toBe('4');
  });

  it('rejecting a first proposal leaves the counted value in force', () => {
    const rejected = decide(
      propose(COUNTED, '4', '2026-11-10'),
      false,
      '2026-11-11',
    );
    expect(rejected.approvedCorrection).toBeNull();
    expect(approvedCorrection(rejected)).toBeNull();
  });

  it('a row stored before 14 Nov 2026 keeps its approved `correction` in force when a new one is proposed', () => {
    const legacyApproved: BaselineCorrection = {
      value: '4',
      reason: 'duplicate stop',
      status: 'approved',
      proposedBy: 'farid',
      proposedAt: '2026-11-01T08:00:00.000Z',
      decidedBy: 'reza',
      decidedAt: '2026-11-01T09:00:00.000Z',
      note: null,
    };
    const legacy: ActionBaseline = { ...COUNTED, correction: legacyApproved };
    expect(correctionInForce(legacy)).toEqual(legacyApproved);
    const waiting = propose(legacy, '3', '2026-11-12');
    expect(waiting.approvedCorrection).toEqual(legacyApproved);
    expect(approvedCorrection(waiting)).toBe('4');
  });

  it('only a correction waiting for a decision can be decided', () => {
    expect(() => decide(COUNTED, true, '2026-11-10')).toThrow(
      'no baseline correction is waiting for a decision',
    );
    expect(() => decide(approvedFour(), false, '2026-11-11')).toThrow(
      'no baseline correction is waiting for a decision',
    );
  });
});
