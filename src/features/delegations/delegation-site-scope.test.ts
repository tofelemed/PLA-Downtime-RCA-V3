import { describe, expect, it } from 'vitest';
import type { RoleDelegationView } from '@/api/v2/types/role-delegations';
import { delegationColumns, type DelegationCellContext } from './components/delegation-columns';
import { EMPTY_DRAFT, toInput } from './model/delegation-draft';

const where = (scopeKind: RoleDelegationView['scopeKind'], siteName: string | undefined) => {
  const ctx = { wide: true, siteName: () => siteName, unitName: () => 'Extruder 1' } as unknown as DelegationCellContext;
  const column = delegationColumns(ctx).find((entry) => entry.id === 'scope');
  return column?.cell({ scopeKind, scopeId: 's1' } as RoleDelegationView, 0);
};

// a site scope covers the units stored on that site only, so it is never worded as wider (hide-site review, item 1)
describe('where a delegation applies', () => {
  it('a site delegation names its site, "One site" while the name is unknown; never the plant or all units', () => {
    expect(where('site', 'HDPE plant')).toBe('Site: HDPE plant');
    expect(where('site', undefined)).toBe('One site');
    expect(where('tenant', 'HDPE plant')).toBe('Whole plant');
    expect(where('unit', 'HDPE plant')).toBe('Extruder 1');
  });

  it('a new delegation is for the whole plant or one unit, as its Where field says; never a site', () => {
    expect(toInput(EMPTY_DRAFT, 'tenant-a')).toMatchObject({ scopeKind: 'tenant', scopeId: 'tenant-a' });
    expect(toInput({ ...EMPTY_DRAFT, unitId: 'u1' }, 'tenant-a')).toMatchObject({ scopeKind: 'unit', scopeId: 'u1' });
  });
});
