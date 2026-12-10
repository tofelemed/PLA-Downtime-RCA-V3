import { describe, expect, it } from 'vitest';
import type { SourceAuthorityVersionView } from '@/api/v2/types/source-authority';
import { newestOfScope } from './use-hierarchy-base';

const version = (id: string, unitId: string | null) => ({ id, unitId }) as SourceAuthorityVersionView;

describe('newestOfScope (S1): where a first source priority draft starts', () => {
  it("takes the unit's own newest version first", () => {
    expect(newestOfScope([version('p2', null), version('u3', 'unit-1'), version('u1', 'unit-1')], 'unit-1')?.id).toBe('u3');
  });

  it('falls back to the newest plant-wide version, then to none (the default form)', () => {
    expect(newestOfScope([version('o1', 'unit-2'), version('p2', null)], 'unit-1')?.id).toBe('p2');
    expect(newestOfScope([version('p2', null), version('u3', 'unit-1')], null)?.id).toBe('p2');
    expect(newestOfScope([], 'unit-1')).toBeNull();
  });
});
