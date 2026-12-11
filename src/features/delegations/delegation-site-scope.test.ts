import { describe, expect, it } from 'vitest';
import type { RoleDelegationView } from '@/api/v2/types/role-delegations';
import { delegationColumns, type DelegationCellContext } from './components/delegation-columns';

const where = (showsSites: boolean, scopeKind: 'tenant' | 'site') => {
  const ctx = { wide: true, showsSites, unitName: () => 'Extruder 1' } as unknown as DelegationCellContext;
  const column = delegationColumns(ctx).find((entry) => entry.id === 'scope');
  return column?.cell({ scopeKind, scopeId: 's1' } as RoleDelegationView, 0);
};

describe('where a site delegation applies (owner 11 Dec 2026)', () => {
  it('names the site only in a plant that shows its sites; with one site it covers all units', () => {
    expect(where(true, 'site')).toBe('One site');
    expect(where(false, 'site')).toBe('All units');
    expect(where(false, 'tenant')).toBe('Whole plant');
  });
});
