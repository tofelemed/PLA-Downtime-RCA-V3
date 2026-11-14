import { describe, expect, it } from 'vitest';
import { setupStep, SETUP_STEPS } from './setup-steps';

/** Today's ids, capabilities and links of the 19 steps: `next-setup-link.ts` and the save dialogs read them (page 43). */
const FROZEN: ReadonlyArray<[string, string, string, string]> = [
  ['plant', 'canAdministerTenant', '/setup/plants', '/setup/plants'],
  ['unit', 'canManageMasterData', '/master-data/units', '/master-data/units/u1'],
  ['assets', 'canManageMasterData', '/master-data/assets', '/master-data/assets'],
  ['products', 'canManageMasterData', '/master-data/products', '/master-data/products'],
  ['codes', 'canViewAnalysis', '/master-data/codes-rules', '/master-data/codes-rules'],
  ['stop-policy', 'canWriteOeePolicy', '/master-data/stop-policy', '/master-data/stop-policy?unitId=u1'],
  ['impact', 'canWriteUnitImpactRules', '/master-data/unit-impact-rules', '/master-data/unit-impact-rules?unitId=u1'],
  ['calendar', 'canViewAnalysis', '/setup/calendars', '/setup/calendars'],
  ['profiles', 'canViewAnalysis', '/setup/profiles', '/setup/profiles'],
  ['connection', 'canReachIntegration', '/connectivity', '/connectivity'],
  ['signals', 'canReachIntegration', '/connectivity', '/connectivity'],
  ['state', 'canWriteStateMappings', '/master-data/unit-state', '/master-data/unit-state?unitId=u1'],
  ['authority', 'canReviewSourcePriority', '/connectivity/source-authority', '/connectivity/source-authority?unitId=u1'],
  ['finance', 'canViewAnalysis', '/finance', '/finance'],
  ['telemetry', 'canReachIntegration', '/connectivity', '/connectivity'],
  ['plan', 'canViewAnalysis', '/planning', '/planning'],
  ['events', 'canViewOperations', '/events', '/events'],
  ['period', 'canViewAnalysis', '/planning', '/planning'],
  ['analysis', 'canViewOperations', '/downtime', '/downtime'],
];

describe('setup steps (page 43 ruling 13)', () => {
  it('steps 11, 15 and 18 use plain words instead of code and role names', () => {
    expect(setupStep('signals').action).toContain('Measurement source keys equal the signal named in the message');
    expect(setupStep('telemetry').verify).toContain('A broker connection and a valid pasted packet do not prove');
    expect(setupStep('period').verify).toContain('A completed calculation and approval history');
    expect(setupStep('period').verify).toContain('A super administrator may perform every role personally');
    const words = SETUP_STEPS.map((step) => `${step.action} ${step.verify}`).join(' ');
    expect(words).not.toMatch(/payload signal|CONNACK|backend|SuperAdmin/);
  });

  it('keeps every step id, capability and link as it was', () => {
    expect(SETUP_STEPS.map((step) => [step.id, step.capability, step.to({ unitId: '' }), step.to({ unitId: 'u1' })])).toEqual(FROZEN);
  });
});
