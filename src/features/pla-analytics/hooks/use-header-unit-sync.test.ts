import { describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';

const header = vi.hoisted(() => ({ selection: { tenant: { id: 't1' }, unit: null as { id: string } | null } as { tenant: { id: string } | null; unit: { id: string } | null } }));
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: header.selection }) }));

const { useHeaderUnitSync } = await import('./use-header-unit-sync');

const start = (hasUnits: boolean, unit: string | null, fillOnArrival = true) => {
  header.selection = { tenant: { id: 't1' }, unit: unit ? { id: unit } : null };
  const onUnits = vi.fn();
  const view = renderHook(() => useHeaderUnitSync(hasUnits, onUnits, fillOnArrival));
  return { onUnits, rerender: view.rerender };
};

describe('header hierarchy drives the units live (owner 13 Dec 2026)', () => {
  it('on arrival the header unit fills an empty units filter; a link’s own units stay', () => {
    expect(start(false, 'u1').onUnits).toHaveBeenCalledWith(['u1']);
    expect(start(true, 'u1').onUnits).not.toHaveBeenCalled();
    expect(start(false, 'u1', false).onUnits).not.toHaveBeenCalled();
  });

  it('a header selection that loads after the page opened is the arrival: a link’s units stay', () => {
    header.selection = { tenant: null, unit: null };
    const onUnits = vi.fn();
    const { rerender } = renderHook(() => useHeaderUnitSync(true, onUnits));
    header.selection = { tenant: { id: 't1' }, unit: null };
    rerender();
    expect(onUnits).not.toHaveBeenCalled();
    header.selection = { tenant: { id: 't1' }, unit: { id: 'u2' } };
    rerender();
    expect(onUnits).toHaveBeenLastCalledWith(['u2']);
  });

  it('choosing a unit shows it, clearing it shows every unit, a plant switch drops the old units', () => {
    const { onUnits, rerender } = start(true, null);
    header.selection = { tenant: { id: 't1' }, unit: { id: 'u2' } };
    rerender();
    expect(onUnits).toHaveBeenLastCalledWith(['u2']);
    header.selection = { tenant: { id: 't1' }, unit: null };
    rerender();
    expect(onUnits).toHaveBeenLastCalledWith([]);
    header.selection = { tenant: { id: 't2' }, unit: null };
    rerender();
    expect(onUnits).toHaveBeenCalledTimes(3);
    rerender();
    expect(onUnits).toHaveBeenCalledTimes(3);
  });
});
