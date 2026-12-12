import { describe, expect, it } from 'vitest';
import type { ConnectionView } from '@/api/v2/types/integrations';
import type { PlanView } from '@/api/v2/types/plans';
import { setupStep, stepHintOf } from './setup-steps';
import { onlyMqttConnection, planOfUnit } from './use-step-records';

const connection = (id: string, sourceType: string, isActive = true) => ({ id, sourceType, isActive }) as ConnectionView;
const plan = (id: string, inForceVersion: number | null) => ({ id, inForceVersion }) as PlanView;

describe('setup guide links open the record once it exists (S5, owner 10 Dec 2026)', () => {
  it('the connection step opens the plant MQTT connection (its last PLA and downtime messages)', () => {
    expect(setupStep('connection').to({ unitId: 'u1', connectionId: 'c1' })).toBe('/connectivity/connections/c1');
    expect(setupStep('connection').to({ unitId: 'u1' })).toBe('/connectivity');
  });

  it('the first period opens the unit plan; without one the plan list', () => {
    expect(setupStep('period').to({ unitId: 'u1', planId: 'p1' })).toBe('/planning/plans/p1');
    expect(setupStep('period').to({ unitId: 'u1', planId: null })).toBe('/planning');
  });

  it('the hint says what is left on the linked record, or how to find it from the list', () => {
    expect(stepHintOf(setupStep('period'), { unitId: 'u1', planId: 'p1' })).toBe('Open one of its generated periods.');
    expect(stepHintOf(setupStep('period'), { unitId: 'u1' })).toBe('Open the approved plan, then one of its generated periods.');
    expect(stepHintOf(setupStep('connection'), { unitId: 'u1', connectionId: 'c1' })).toBe('Its page shows the last PLA and downtime messages.');
    expect(stepHintOf(setupStep('connection'), { unitId: 'u1' })).toBe('Open the saved connection to see its last messages.');
  });

  it('the connection is the only active MQTT one; with none or several the guide keeps the list', () => {
    expect(onlyMqttConnection([connection('c1', 'mqtt'), connection('c2', 'pi_web_api'), connection('c3', 'mqtt', false)])).toBe('c1');
    expect(onlyMqttConnection([connection('c1', 'mqtt'), connection('c2', 'mqtt')])).toBeNull();
    expect(onlyMqttConnection([])).toBeNull();
  });

  it('the plan is the one with an approved version, else the newest listed', () => {
    expect(planOfUnit([plan('p2', null), plan('p1', 1)])).toBe('p1');
    expect(planOfUnit([plan('p2', null), plan('p1', null)])).toBe('p2');
    expect(planOfUnit([])).toBeNull();
  });
});
