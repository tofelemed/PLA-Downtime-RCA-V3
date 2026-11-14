import { UnitImpactRule } from '../../plant-model/entities/unit-impact-rule.entity';
import { toUnitImpactRuleView } from './unit-impact-rules-v2.view';

const day = (iso: string) => new Date(`${iso}T00:00:00Z`);

function rule(patch: Partial<UnitImpactRule>): UnitImpactRule {
  return Object.assign(new UnitImpactRule(), {
    id: 'r1',
    tenantId: 't1',
    unitId: 'u1',
    assetId: 'a1',
    mode: 'full_stop',
    fraction: null,
    standbyAssetId: null,
    takeoverSeconds: 0,
    reason: 'One of two feed trains',
    effectiveFrom: day('2026-10-01'),
    effectiveTo: null,
    version: 1,
    state: 'approved',
    createdBy: 'farid',
    approvedBy: 'reza',
    approvedAt: day('2026-10-02'),
    rowVersion: 1,
    createdAt: day('2026-10-01'),
    updatedAt: day('2026-10-02'),
    ...patch,
  });
}

/** X-4 (owner D24, page 51 Ask 51.3): who drafted and approved, and the server's in-force mark. */
describe('unit impact rule view', () => {
  it('marks an approved rule whose validity holds now as in force, with its author and approver', () => {
    expect(toUnitImpactRuleView(rule({}))).toMatchObject({
      inForce: true,
      createdBy: 'farid',
      approvedBy: 'reza',
      version: 1,
    });
  });

  it('never marks a draft, a retired rule or one outside its validity', () => {
    expect(toUnitImpactRuleView(rule({ state: 'draft' })).inForce).toBe(false);
    expect(toUnitImpactRuleView(rule({ state: 'retired' })).inForce).toBe(
      false,
    );
    expect(
      toUnitImpactRuleView(rule({ effectiveTo: day('2026-10-05') })).inForce,
    ).toBe(false);
    expect(
      toUnitImpactRuleView(rule({ effectiveFrom: day('2099-01-01') })).inForce,
    ).toBe(false);
  });
});
