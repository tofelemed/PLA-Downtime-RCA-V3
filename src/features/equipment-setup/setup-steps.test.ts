import { describe, expect, it } from 'vitest';
import { capabilitiesOf } from '@/features/auth/capabilities';
import { canDoStep, canOpenStep, openRelatedLinks, setupStep, SETUP_STEPS } from './setup-steps';

const opens = (role: string, ids: string[]) => ids.map((id) => canOpenStep(setupStep(id), capabilitiesOf([role])));
const relatedOf = (role: string, id: string) => openRelatedLinks(setupStep(id), capabilitiesOf([role])).map((link) => link.label);

/** The ids, capabilities and links of the setup sequence (owner 10 Dec 2026): `next-setup-link.ts`, the save dialogs and the menu order read them. */
const FROZEN: ReadonlyArray<[string, string, string, string]> = [
  ['plant', 'canAdministerTenant', '/setup/plants', '/setup/plants'],
  ['plant-settings', 'canReadPlantSettings', '/setup/plant-settings', '/setup/plant-settings'],
  ['hierarchy', 'canReachMasterData', '/setup/hierarchy', '/setup/hierarchy'],
  ['users', 'canUseUserManagement', '/users', '/users'],
  ['unit', 'canManageMasterData', '/master-data/units', '/master-data/units/u1'],
  ['assets', 'canManageMasterData', '/master-data/assets', '/master-data/assets'],
  ['products', 'canManageMasterData', '/master-data/products', '/master-data/products'],
  ['plant-flow', 'canReachPlantEquipment', '/master-data/plant-flow', '/master-data/plant-flow'],
  ['codes', 'canViewAnalysis', '/master-data/codes-rules', '/master-data/codes-rules'],
  ['failures', 'canManageMasterData', '/master-data/failure-dictionary', '/master-data/failure-dictionary'],
  ['stop-policy', 'canWriteOeePolicy', '/master-data/stop-policy', '/master-data/stop-policy?unitId=u1'],
  ['impact', 'canWriteUnitImpactRules', '/master-data/unit-impact-rules', '/master-data/unit-impact-rules?unitId=u1'],
  ['standby', 'canWriteStandby', '/master-data/standby-equipment', '/master-data/standby-equipment'],
  ['calendar', 'canViewAnalysis', '/setup/calendars', '/setup/calendars'],
  ['profiles', 'canViewAnalysis', '/setup/profiles', '/setup/profiles'],
  ['cadence', 'canReadPlantSettings', '/setup/loss-accounting', '/setup/loss-accounting'],
  ['finance', 'canViewAnalysis', '/finance', '/finance'],
  ['rca-templates', 'canReachRcaLibrary', '/master-data/rca/templates', '/master-data/rca/templates'],
  ['rca-causes', 'canReachRcaLibrary', '/master-data/rca/causes', '/master-data/rca/causes'],
  ['rca-checklists', 'canReachRcaLibrary', '/master-data/rca/checklists', '/master-data/rca/checklists'],
  ['connection', 'canReachIntegration', '/connectivity', '/connectivity'],
  ['signals', 'canReachIntegration', '/connectivity', '/connectivity'],
  ['state', 'canWriteStateMappings', '/master-data/unit-state', '/master-data/unit-state?unitId=u1'],
  ['authority', 'canReviewSourcePriority', '/connectivity/source-authority', '/connectivity/source-authority?unitId=u1'],
  ['telemetry', 'canReachIntegration', '/connectivity', '/connectivity'],
  ['go-live', 'canReachMasterData', '/equipment-setup', '/equipment-setup?unitId=u1'],
  ['plan', 'canViewAnalysis', '/planning', '/planning'],
  ['events', 'canViewOperations', '/events', '/events'],
  ['period', 'canViewAnalysis', '/planning', '/planning'],
  ['analysis', 'canViewOperations', '/downtime', '/downtime'],
];

describe('setup steps (page 43 ruling 13)', () => {
  it('no setup step names a pilot plant, exchange rates or a PI default (P8 8.2e)', () => {
    expect(SETUP_STEPS.filter((s) => /extruder|HDPE|exchange|\bFX\b|\bPI\b/i.test(`${s.title} ${s.action} ${s.verify}`)).map((s) => s.id)).toEqual([]);
    expect(setupStep('authority').verify).toBe('The approved priority names the MQTT gateway output for this unit. A connected broker alone does not make it the source.');
    expect(setupStep('finance').title).toBe('Valuation');
  });

  it('steps 11, 15 and 18 use plain words instead of code and role names', () => {
    expect(setupStep('signals').action).toContain('Measurement source keys equal the signal named in the message');
    expect(setupStep('telemetry').verify).toContain('A broker connection and a valid pasted packet do not prove');
    expect(setupStep('period').verify).toContain('A completed calculation and approval history');
    expect(setupStep('period').verify).toContain('A super administrator may perform every role personally');
    const words = SETUP_STEPS.map((step) => `${step.action} ${step.verify}`).join(' ');
    expect(words).not.toMatch(/payload signal|CONNACK|backend|SuperAdmin/);
  });

  it('keeps every step id, capability and link of the sequence', () => {
    expect(SETUP_STEPS.map((step) => [step.id, step.capability, step.to({ unitId: '' }), step.to({ unitId: 'u1' })])).toEqual(FROZEN);
  });

  it('words (UI review 43.4): no "payload", and the control names match Connectivity\'s labels', () => {
    const words = SETUP_STEPS.map((step) => [step.action, step.verify, step.hint ?? '', ...(step.related ?? []).map((link) => link.label)].join(' ')).join(' ');
    expect(words).not.toMatch(/payload/i);
    expect(setupStep('connection').action).toContain('the gateway topic prefix and units.');
    expect(setupStep('connection').action).not.toMatch(/message profile/);
    expect(setupStep('signals').action).toContain('Use New signal for state and output.');
    expect(setupStep('connection').related?.map((link) => link.label)).toEqual(['New connection']);
    expect(setupStep('telemetry').hint).toBe('Open the saved connection, then its Setup readiness, Signals and Quarantine tabs.');
  });
});

describe('who can do a step (fix wave 7): a suggested next step must be reachable by the reader', () => {
  it('Go live needs a go-live role, not only the guide page: an operator opens the page but cannot mark the unit live', () => {
    const goLive = setupStep('go-live');
    expect(canOpenStep(goLive, capabilitiesOf(['operator']))).toBe(true);
    expect(canDoStep(goLive, capabilitiesOf(['operator']))).toBe(false);
    expect(['TenantAdmin', 'manager_approver'].map((role) => canDoStep(goLive, capabilitiesOf([role])))).toEqual([true, true]);
  });

  it('a step without its own action gate is done by whoever opens its page', () => {
    expect(canDoStep(setupStep('events'), capabilitiesOf(['operator']))).toBe(canOpenStep(setupStep('events'), capabilitiesOf(['operator'])));
  });
});

describe('who opens a step (UI review 43.1): a master-data step follows its page gate', () => {
  it('a manager approver opens Plant hierarchy, Assets and Products, not Organizations & plants or Production units', () => {
    expect(opens('manager_approver', ['plant', 'hierarchy', 'unit', 'assets', 'products'])).toEqual([false, true, false, true, true]);
  });

  it('a production accountant opens Stop and plan policy, Unit impact rules and Unit state, not the Failure dictionary', () => {
    expect(opens('production_accountant', ['stop-policy', 'impact', 'state'])).toEqual([true, true, true]);
    expect(opens('production_accountant', ['codes', 'failures'])).toEqual([true, false]);
  });

  it('a reliability engineer opens Stop and plan policy, Unit state and the Failure dictionary', () => {
    expect(opens('reliability_engineer', ['stop-policy', 'state', 'failures'])).toEqual([true, true, true]);
  });

  it('the codes step no longer asks for loss categories (6.4b, C07): the library is gone', () => {
    expect(setupStep('codes').action).not.toMatch(/loss categor/i);
    expect(setupStep('codes').action).toContain('reason codes');
  });

  it('a related link outside master data keeps the step\'s own gate; one the reader cannot open is left out', () => {
    expect(relatedOf('SuperAdmin', 'plant')).toEqual([]);
    expect(relatedOf('SuperAdmin', 'unit')).toEqual(['Create production unit']);
    expect(relatedOf('manager_approver', 'unit')).toEqual([]);
  });
});
