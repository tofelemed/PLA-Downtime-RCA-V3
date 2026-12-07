import { describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useDeclaredCapacity } from './use-declared-capacity';

const mode = vi.hoisted(() => ({ isDeclared: false, anyDeclared: false, isLoading: false, calls: [] as Array<string | undefined> }));
vi.mock('@/features/accounting-mode/use-loss-accounting-mode', () => ({
  useLossAccountingMode: (unitId?: string) => {
    mode.calls.push(unitId);
    return { isDeclared: mode.isDeclared, anyDeclared: mode.anyDeclared, isLoading: mode.isLoading, perUnit: !unitId };
  },
}));

describe('useDeclaredCapacity (4.10b, A31)', () => {
  it('without a unit, Reports read the server’s anyDeclared: a plant with one declared unit has no capacity figures', () => {
    Object.assign(mode, { isDeclared: false, anyDeclared: true, calls: [] });
    expect(renderHook(() => useDeclaredCapacity()).result.current).toMatchObject({ declared: true, loading: false });
    expect(mode.calls).toEqual([undefined]);
  });

  it('no declared unit: capacity figures are asked', () => {
    Object.assign(mode, { anyDeclared: false });
    expect(renderHook(() => useDeclaredCapacity()).result.current).toMatchObject({ declared: false });
  });
});
