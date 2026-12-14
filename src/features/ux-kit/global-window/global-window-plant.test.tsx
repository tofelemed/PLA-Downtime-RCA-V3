import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GlobalWindowProvider } from './global-window-context';
import { useGlobalWindow, useGlobalWindowControl } from './use-global-window';

const plant = vi.hoisted(() => ({ id: 'plant-a' }));
vi.mock('@/contexts/plant-selection-context-value', () => ({
  useOptionalPlantSelection: () => ({ selection: { tenant: { id: plant.id } }, loading: false }),
}));

const PICKED = { from: '2026-11-12T02:30:00.000Z', to: '2026-11-21T02:30:00.000Z', start: '2026-11-12', end: '2026-11-20' };

function Wrapper({ children }: { children: ReactNode }) {
  return (
    <MemoryRouter initialEntries={['/dashboard']}>
      <GlobalWindowProvider>{children}</GlobalWindowProvider>
    </MemoryRouter>
  );
}

describe('global window: a picked range resets on a plant change (owner 13 Dec 2026)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    plant.id = 'plant-a';
  });

  it('keeps the range on the same plant and clears it on another plant', () => {
    const first = renderHook(() => ({ page: useGlobalWindow(), control: useGlobalWindowControl() }), { wrapper: Wrapper });
    act(() => first.result.current.control?.setCustom(PICKED));
    expect(first.result.current.page.custom).toEqual(PICKED);
    first.unmount();

    const same = renderHook(() => useGlobalWindow(), { wrapper: Wrapper });
    expect(same.result.current.custom).toEqual(PICKED);
    same.unmount();

    plant.id = 'plant-b';
    const other = renderHook(() => useGlobalWindow(), { wrapper: Wrapper });
    expect(other.result.current.custom).toBeNull();
  });
});
