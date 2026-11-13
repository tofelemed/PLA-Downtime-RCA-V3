import { describe, expect, it } from 'vitest';
import { priorityLabel } from './rca-labels';

/** Page 18 ruling 11, R-1: an empty priority is absent, never "Medium" (rca-sme invariant 16). */
describe('priorityLabel', () => {
  it('reads "Not set" for no priority', () => {
    expect(priorityLabel(null)).toBe('Not set');
    expect(priorityLabel('')).toBe('Not set');
  });

  it('keeps a set priority as it is', () => {
    expect(priorityLabel('High')).toBe('High');
    expect(priorityLabel('Critical')).toBe('Critical');
  });
});

/** Page 19 ruling 10: one tone per field, read from the shared maps (never a copy). */
describe('workspace tone lookups', () => {
  it('a case status reads its tone; no status is a draft', async () => {
    const { caseStatusTone } = await import('./rca-labels');
    expect(caseStatusTone('Closure Review')).toBe('warning');
    expect(caseStatusTone('Closed')).toBe('success');
    expect(caseStatusTone(null)).toBe('neutral');
  });

  it('an evaluated action reads its verdict tone; the others their verification tone', async () => {
    const { verificationTone } = await import('./rca-labels');
    expect(verificationTone({ verificationStatus: 'evaluated', verdict: 'insufficient_evidence' })).toBe('warning');
    expect(verificationTone({ verificationStatus: 'evaluated', verdict: 'effective' })).toBe('success');
    expect(verificationTone({ verificationStatus: 'evaluated', verdict: 'not_effective' })).toBe('danger');
    expect(verificationTone({ verificationStatus: 'due', verdict: null })).toBe('warning');
    expect(verificationTone({ verificationStatus: 'pending', verdict: null })).toBe('info');
    expect(verificationTone({ verificationStatus: 'not_planned', verdict: null })).toBe('neutral');
  });

  it('an evidence request: no request is neutral, never a pending warning', async () => {
    const { requestStatusTone } = await import('./rca-labels');
    expect(requestStatusTone({ task: null, taskStatus: 'pending' })).toBe('neutral');
    expect(requestStatusTone({ task: 'Export the trend', taskStatus: 'pending' })).toBe('warning');
    expect(requestStatusTone({ task: 'Export the trend', taskStatus: 'completed' })).toBe('success');
  });
});
