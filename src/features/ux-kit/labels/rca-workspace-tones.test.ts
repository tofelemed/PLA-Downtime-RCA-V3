import { describe, expect, it } from 'vitest';
import { toneOf } from '../status-tone';
import { RCA_EVIDENCE_TASK_LABELS, RCA_VERDICT_LABELS } from './rca-labels';
import { PRIORITY_TONES, RCA_CASE_STATUS_TONES, RCA_EVIDENCE_REQUEST_TONES, RCA_VERDICT_TONES, RCA_VERIFICATION_TONES } from './status-tones';

describe('page 19: workspace tones (R-1, Ask 2 A, ruling 10)', () => {
  it('Closure review waits for an approver: warning', () => {
    expect(RCA_CASE_STATUS_TONES['Closure Review']).toBe('warning');
  });

  it('every priority is one neutral classification badge, and so is no priority', () => {
    expect(new Set(Object.values(PRIORITY_TONES))).toEqual(new Set(['neutral']));
    expect(toneOf(PRIORITY_TONES, null)).toBe('neutral');
  });

  it('verdicts: effective success, not effective danger, not enough evidence yet warning', () => {
    expect(Object.keys(RCA_VERDICT_TONES).sort()).toEqual(Object.keys(RCA_VERDICT_LABELS).sort());
    expect(RCA_VERDICT_TONES).toEqual({ effective: 'success', not_effective: 'danger', insufficient_evidence: 'warning' });
  });

  it('verification: not planned neutral, window open info, due warning; an evaluated action reads its verdict tone', () => {
    expect(RCA_VERIFICATION_TONES).toEqual({ not_planned: 'neutral', pending: 'info', due: 'warning', evaluated: 'neutral' });
  });

  it('an evidence request: pending warning, done success; never an alarm', () => {
    expect(Object.keys(RCA_EVIDENCE_REQUEST_TONES).sort()).toEqual(Object.keys(RCA_EVIDENCE_TASK_LABELS).sort());
    expect(RCA_EVIDENCE_REQUEST_TONES).toEqual({ pending: 'warning', completed: 'success' });
  });
});
