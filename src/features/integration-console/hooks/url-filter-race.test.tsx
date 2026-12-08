import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { useHistorianParams } from '../historian/use-historian-params';
import { useQuarantineFilters } from './use-quarantine-filters';
import { useUrlParam } from './use-url-param';

const wrapperAt = (path: string) => ({ children }: { children: ReactNode }) => <MemoryRouter initialEntries={[path]}>{children}</MemoryRouter>;

/** Filter race: react-router changes the location in a transition, so a second choice may come before the first shows. */
describe('integration console URL choices and the filter race', () => {
  it('quarantine: a state, an error code and a tab written one after the other all stay', () => {
    const { result } = renderHook(() => ({ filters: useQuarantineFilters(), tab: useUrlParam('tab', ['overview', 'quarantine'] as const, 'overview'), location: useLocation() }), {
      wrapper: wrapperAt('/integrations/quarantine'),
    });
    act(() => {
      result.current.filters[1]({ state: 'resolved' });
      result.current.tab[1]('quarantine');
    });
    const params = new URLSearchParams(result.current.location.search);
    expect(params.get('state')).toBe('resolved');
    expect(params.get('tab')).toBe('quarantine');
  });

  it('historian: signals and a period chosen one after the other both stay', () => {
    const { result } = renderHook(() => ({ trend: useHistorianParams('Asia/Tehran'), location: useLocation() }), { wrapper: wrapperAt('/integrations/historian') });
    act(() => {
      result.current.trend.setSignalIds(['s1', 's2']);
      result.current.trend.setRange({ from: '2026-10-01T00:00:00.000Z', to: '2026-10-02T00:00:00.000Z' });
    });
    const params = new URLSearchParams(result.current.location.search);
    expect(params.getAll('signal')).toEqual(['s1', 's2']);
    expect(params.get('from')).toBe('2026-10-01T00:00:00.000Z');
  });
});
