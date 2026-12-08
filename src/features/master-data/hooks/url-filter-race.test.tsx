import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { useListFilters } from './use-list-filters';

const wrapper = ({ children }: { children: ReactNode }) => <MemoryRouter initialEntries={['/master-data/assets?unitId=u1']}>{children}</MemoryRouter>;

/** Filter race: react-router changes the location in a transition, so a second choice may come before the first shows. */
describe('master-data list filters and the filter race', () => {
  it('a search, a status and the unit scope written one after the other all stay', () => {
    const { result } = renderHook(() => ({ list: useListFilters(), other: useLatestSearchParams()[1], location: useLocation() }), { wrapper });
    act(() => {
      result.current.list.update({ q: 'pump' });
      result.current.list.update({ status: 'retired' });
      result.current.other((latest) => {
        const next = new URLSearchParams(latest);
        next.set('unitId', 'u2');
        return next;
      });
    });
    const params = new URLSearchParams(result.current.location.search);
    expect(params.get('q')).toBe('pump');
    expect(params.get('status')).toBe('retired');
    expect(params.get('unitId')).toBe('u2');
  });
});
