import { describe, expect, it } from 'vitest';
import type { EquipmentReadinessView, ReadinessCheckView } from '@/api/v2/types/equipment-readiness';
import { capabilitiesOf } from '@/features/auth/capabilities';
import { continueStepId } from './next-step';
import { phaseState } from './phase-state';

const check = (stepId: string, status: ReadinessCheckView['status']): ReadinessCheckView => ({ id: `${stepId}-${status}`, stepId, label: stepId, status, detail: '', coverage: null });
const snapshot = (checks: ReadinessCheckView[]): EquipmentReadinessView => ({ tenantId: 't', unitId: 'u', productId: null, operatingMode: 'normal', from: '', to: '', asOf: '', checks });

describe('phase state (owner 14 Dec 2026): from the unit\'s checks only', () => {
  it('none without checks, or while no check covers the phase', () => {
    expect(phaseState(null, 'rules')).toBeNull();
    expect(phaseState(snapshot([check('codes', 'ready')]), 'validation')).toBeNull();
  });

  it('Ready, Not started (every covered step missing), else ready of total; an optional-only step is left out', () => {
    expect(phaseState(snapshot([check('codes', 'ready'), check('impact', 'optional')]), 'rules')).toEqual({ kind: 'ready', total: 1 });
    expect(phaseState(snapshot([check('unit', 'missing'), check('assets', 'missing')]), 'equipment')).toEqual({ kind: 'not-started', total: 2 });
    expect(phaseState(snapshot([check('unit', 'ready'), check('assets', 'needs_attention'), check('products', 'missing')]), 'equipment')).toEqual({ kind: 'partial', ready: 1, total: 3 });
    // a step is ready only when all its checks passed
    expect(phaseState(snapshot([check('profiles', 'ready'), check('profiles', 'missing')]), 'rules')).toEqual({ kind: 'not-started', total: 1 });
  });
});

describe('continue step', () => {
  const admin = capabilitiesOf(['SuperAdmin']);
  it('with a unit: the next step from its checks; nothing while they load', () => {
    expect(continueStepId(snapshot([check('unit', 'ready'), check('codes', 'missing')]), admin, true)).toBe('codes');
    expect(continueStepId(null, admin, true)).toBeNull();
  });

  it('without a unit: the first required plant-level step the user can do', () => {
    expect(continueStepId(null, admin, false)).toBe('plant');
    expect(continueStepId(null, capabilitiesOf(['manager_approver']), false)).not.toBe('plant');
  });
});
