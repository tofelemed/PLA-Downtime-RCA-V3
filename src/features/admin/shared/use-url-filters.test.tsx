import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { useUrlFilters } from './use-url-filters';

const DEFAULTS = { status: 'all', q: '' } as const;
const wrapper = ({ children }: { children: ReactNode }) => <MemoryRouter initialEntries={['/audit?keep=1']}>{children}</MemoryRouter>;

describe('useUrlFilters and the filter race', () => {
  it('two filters written before the router shows the first (a transition) both stay', () => {
    const { result } = renderHook(() => ({ filters: useUrlFilters(DEFAULTS), location: useLocation() }), { wrapper });
    act(() => {
      result.current.filters[1]({ status: 'Open' });
      result.current.filters[1]({ q: 'pump' });
    });
    const params = new URLSearchParams(result.current.location.search);
    expect(params.get('status')).toBe('Open');
    expect(params.get('q')).toBe('pump');
    expect(params.get('keep')).toBe('1');
  });
});
