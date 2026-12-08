import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { useUrlParam } from './use-url-param';
import { useUrlText } from './use-url-text';

const wrapper = ({ children }: { children: ReactNode }) => <MemoryRouter initialEntries={['/codes']}>{children}</MemoryRouter>;

describe('codes admin URL params and the filter race', () => {
  it('a tab, a status and a search written before the router shows the first (a transition) all stay', () => {
    const { result } = renderHook(
      () => ({ tab: useUrlParam('tab', ['reasons', 'causes'] as const, 'reasons'), status: useUrlParam('status', ['all', 'active'] as const, 'all'), q: useUrlText('q'), location: useLocation() }),
      { wrapper },
    );
    act(() => {
      result.current.tab[1]('causes');
      result.current.status[1]('active');
      result.current.q[1]('seal');
    });
    const params = new URLSearchParams(result.current.location.search);
    expect(params.get('tab')).toBe('causes');
    expect(params.get('status')).toBe('active');
    expect(params.get('q')).toBe('seal');
  });
});
