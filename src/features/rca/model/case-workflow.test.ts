import { describe, expect, it } from 'vitest';
import type { RcaGateIssue } from '@/api/v2/types/rca-workflow';
import { moveBlockedReason, moveReady, workflowMoves } from './case-workflow';

const movesOf = (status: string, next: Array<{ to: string; gates: string[] }>) => workflowMoves({ status, next } as Parameters<typeof workflowMoves>[0]);
const EMPTY = { note: '', residualRisk: '' };
const RISK: RcaGateIssue = { code: 'RESIDUAL_RISK_MISSING', field: 'residualRisk', message: 'state how the residual risk is disposed of' };
const EVIDENCE: RcaGateIssue = { code: 'ACTION_EVIDENCE_MISSING', field: 'actions', message: 'record the evidence' };

describe('page 19 ruling 14: a disabled move says why', () => {
  it('a move that needs a reason names its purpose', () => {
    const [reopen] = movesOf('Closed', [{ to: 'Analysis', gates: ['note', 'independent_approval'] }]);
    expect(moveBlockedReason(reopen, [], EMPTY)).toBe('Write a reason to reopen.');
    const [reject] = movesOf('Closure Review', [{ to: 'Monitoring', gates: ['independent_approval', 'note'] }]);
    expect(moveBlockedReason(reject, [], EMPTY)).toBe('Write a reason to reject the closure.');
    const [back] = movesOf('Monitoring', [{ to: 'Analysis', gates: ['note'] }]);
    expect(moveBlockedReason(back, [], { note: '  ', residualRisk: '' })).toBe('Write a reason to go back.');
    expect(moveBlockedReason(back, [], { note: 'A repeat was seen', residualRisk: '' })).toBeNull();
  });

  it('a closure request asks for the residual risk, which its own blocker is about', () => {
    const [request] = movesOf('Monitoring', [{ to: 'Closure Review', gates: ['closure_request'] }]);
    expect(moveBlockedReason(request, [RISK], EMPTY)).toBe('Write the residual risk to request closure.');
    expect(moveBlockedReason(request, [RISK, EVIDENCE], EMPTY)).toBe('Clear the blockers above first.');
    expect(moveBlockedReason(request, [], { note: '', residualRisk: 'Spare seal kept on site' })).toBeNull();
  });

  it('server blockers come first, and a ready move has no reason', () => {
    const [accept] = movesOf('Analysis', [{ to: 'Monitoring', gates: ['investigation'] }]);
    expect(moveBlockedReason(accept, [EVIDENCE], EMPTY)).toBe('Clear the blockers above first.');
    expect(moveBlockedReason(accept, [], EMPTY)).toBeNull();
    expect(moveReady(accept, [], EMPTY)).toBe(true);
    expect(moveReady(accept, [EVIDENCE], EMPTY)).toBe(false);
  });
});
