import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { useDictionaryFilters } from './use-dictionary-filters';

const wrapper = ({ children }: { children: ReactNode }) => <MemoryRouter initialEntries={['/master-data/failure-dictionary']}>{children}</MemoryRouter>;

/** Filter race: react-router changes the location in a transition, so a second choice may come before the first shows. */
describe('failure dictionary filters and the filter race', () => {
  it('a search, a list and an equipment class written one after the other all stay', () => {
    const { result } = renderHook(() => ({ state: useDictionaryFilters(), location: useLocation() }), { wrapper });
    act(() => {
      result.current.state.setQ('seal');
      result.current.state.setKind('failure_modes');
      result.current.state.setEquipmentClass('pump');
    });
    const params = new URLSearchParams(result.current.location.search);
    expect(params.get('q')).toBe('seal');
    expect(params.get('kind')).toBe('failure_modes');
    expect(params.get('class')).toBe('pump');
  });
});
