import { describe, expect, it } from 'vitest';
import type { RcaCaseReadinessView } from '@/api/v2/types/rca-workflow';
import { methodRequirement, methodState } from './method-requirements';

type Readiness = Pick<RcaCaseReadinessView, 'rules' | 'methodsWithContent'>;

const readiness = (methodGroups: string[][] | null, methodsWithContent: string[] = [], depth: string[][] = []): Readiness =>
  ({
    rules: { fiveWhyGuidelineLevels: 5, consequenceClass: 'significant', methodGroups, investigationDepth: { methodGroups: depth } },
    methodsWithContent,
  }) as unknown as Readiness;

describe('the "Required" badge of a method (P03 §8 item 23)', () => {
  it('a method alone in a group is required by itself; in a group, one of n', () => {
    const r = readiness([['five_why'], ['fishbone', 'logic_tree', 'fault_tree']]);
    expect(methodRequirement('five-why', r)).toEqual({ of: 1, members: '5-Why', met: false });
    expect(methodRequirement('fishbone', r)).toEqual({ of: 3, members: 'Fishbone, Logic tree, Fault tree', met: false });
    expect(methodRequirement('fmea', r)).toBeNull();
  });

  it('the smallest group holding the method wins, across the depth and the policy groups', () => {
    const r = readiness([['fishbone', 'logic_tree']], [], [['fishbone']]);
    expect(methodRequirement('fishbone', r)?.of).toBe(1);
  });

  it('a group is met when any of its methods has content on the server', () => {
    expect(methodRequirement('fishbone', readiness([['fishbone', 'logic_tree']], ['logic_tree']))?.met).toBe(true);
  });

  it('the event diagram and the timeline are one method', () => {
    const r = readiness([['timeline']]);
    expect(methodRequirement('event-diagram', r)?.of).toBe(1);
    expect(methodRequirement('timeline', r)?.of).toBe(1);
  });

  it('no badge while the readiness or the class is unknown', () => {
    expect(methodRequirement('five-why', undefined)).toBeNull();
    expect(methodRequirement('five-why', readiness(null))).toBeNull();
  });
});

describe('the state of a method', () => {
  it('"Done" from the server count, "In progress" for a save it does not count, else "Not started"', () => {
    const r = readiness(null, ['fmea']);
    expect(methodState('fmea', r, { kind: 'not_started', text: 'Not started' })).toBe('done');
    expect(methodState('five-why', r, { kind: 'started', text: 'Saved' })).toBe('in_progress');
    expect(methodState('barrier', r, { kind: 'not_started', text: 'Not started' })).toBe('not_started');
  });
});
