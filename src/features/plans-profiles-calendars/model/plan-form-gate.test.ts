import { describe, expect, it } from 'vitest';
import { planFormGate } from './plan-form-gate';

const v = (approvalState: 'draft' | 'submitted' | 'approved' | 'superseded') => ({ approvalState });

describe('planFormGate (page 35 ruling 10, Ask 35.1)', () => {
  it('a new plan opens the form for a writer', () => {
    expect(planFormGate({ kind: 'create', canWritePlans: true })).toBe('form');
  });

  it('any mode refuses a role that cannot write plans', () => {
    expect(planFormGate({ kind: 'create', canWritePlans: false })).toBe('no-write');
    expect(planFormGate({ kind: 'edit', version: v('draft'), canWritePlans: false })).toBe('no-write');
    expect(planFormGate({ kind: 'new-version', version: v('approved'), canWritePlans: false })).toBe('no-write');
  });

  it('edit: a draft opens the form; approved or superseded is frozen; submitted waits for a return', () => {
    expect(planFormGate({ kind: 'edit', version: v('draft'), canWritePlans: true })).toBe('form');
    expect(planFormGate({ kind: 'edit', version: v('approved'), canWritePlans: true })).toBe('frozen');
    expect(planFormGate({ kind: 'edit', version: v('superseded'), canWritePlans: true })).toBe('frozen');
    expect(planFormGate({ kind: 'edit', version: v('submitted'), canWritePlans: true })).toBe('submitted');
  });

  it('new version: the form after an approval; a notice while a version is open', () => {
    expect(planFormGate({ kind: 'new-version', version: v('approved'), canWritePlans: true })).toBe('form');
    expect(planFormGate({ kind: 'new-version', version: v('draft'), canWritePlans: true })).toBe('open-exists');
    expect(planFormGate({ kind: 'new-version', version: v('submitted'), canWritePlans: true })).toBe('open-exists');
  });
});
