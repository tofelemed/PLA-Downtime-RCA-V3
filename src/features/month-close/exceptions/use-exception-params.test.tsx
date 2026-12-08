import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { useExceptionParams } from './use-exception-params';

const wrapper = ({ children }: { children: ReactNode }) => <MemoryRouter initialEntries={['/month-close?section=exceptions']}>{children}</MemoryRouter>;

describe('useExceptionParams and the filter race', () => {
  it('a problem and a unit written before the router shows the first (a transition) both stay', () => {
    const { result } = renderHook(() => ({ exceptions: useExceptionParams(), location: useLocation() }), { wrapper });
    act(() => {
      result.current.exceptions.set('problem', 'p1');
      result.current.exceptions.set('unit', 'u1');
    });
    const params = new URLSearchParams(result.current.location.search);
    expect(params.get('problem')).toBe('p1');
    expect(params.get('unit')).toBe('u1');
    expect(params.get('section')).toBe('exceptions');
  });
});
