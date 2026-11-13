import { describe, expect, it } from 'vitest';
import type { RcaCaseView } from '@/api/v2/types/rca';
import { progressSteps } from './case-progress';

const base = { evidence: [], logicTree: [], teamMemberIds: [], recommendations: [], description: null, teamCharter: null, rootCause: null, status: 'Draft' };
const caseOf = (patch: Record<string, unknown>) => ({ ...base, ...patch }) as unknown as RcaCaseView;
const factsOf = (...args: Parameters<typeof progressSteps>) => progressSteps(...args).map((step) => step.fact);

describe('page 19 Ask 6 A: the progress steps read count facts, the rules live in the help', () => {
  it('the closed investigation: what it has, in counts', () => {
    const closed = caseOf({
      status: 'Closed', description: 'Extruder stopped', teamCharter: 'Mission', teamMemberIds: ['u1', 'u2'], rootCause: 'Inspection gap',
      evidence: [{}, {}, {}, {}],
    });
    expect(factsOf(closed, false, [{ status: 'done' }, { status: 'done' }], '18 Oct')).toEqual([
      'Statement, charter, 2 team members',
      '4 evidence items',
      'Root cause written down',
      '2 actions, 2 done',
      'Approved 18 Oct',
    ]);
  });

  it('the draft: what is missing is named, and a method with content is not a root cause', () => {
    const draft = caseOf({ description: 'Pelletiser vibration', evidence: [{}] });
    expect(factsOf(draft, true, [])).toEqual(['Statement only; no charter, no team', '1 evidence item', 'A method has content; no root cause yet', '0 actions, 0 done', 'Not requested']);
    expect(factsOf(caseOf({}), false, [])[0]).toBe('No statement, no charter, no team');
    expect(factsOf(caseOf({ description: 'x', teamCharter: 'y' }), false, [])[0]).toBe('Statement, charter; no team');
    expect(factsOf(caseOf({}), false, [])[2]).toBe('No method and no root cause yet');
  });

  it('closure review says it waits for the approver; a closed case without a date still reads approved', () => {
    expect(factsOf(caseOf({ status: 'Closure Review' }), false, [])[4]).toBe('Requested; waiting for an independent manager approver');
    expect(factsOf(caseOf({ status: 'Closed' }), false, [])[4]).toBe('Approved');
  });

  it('the done rules are unchanged (a guide, not the gate)', () => {
    const steps = progressSteps(caseOf({ description: 'x', teamCharter: 'y', teamMemberIds: ['u1'], evidence: [{}], logicTree: [{}] }), false, [{ status: 'done' }, { status: 'cancelled' }]);
    expect(steps.map((step) => step.done)).toEqual([true, true, true, true, false]);
    expect(steps.map((step) => step.label)).toEqual(['Definition', 'Data collection', 'Analysis', 'Actions', 'Closure']);
  });

  it('actions loading or failed say so, never a count', () => {
    expect(factsOf(caseOf({}), false, undefined)[3]).toBe('Loading the actions…');
    expect(factsOf(caseOf({}), false, 'error')[3]).toBe('The actions could not be loaded');
  });
});
