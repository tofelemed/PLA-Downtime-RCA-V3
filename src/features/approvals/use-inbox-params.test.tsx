import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { APPROVAL_KINDS } from './approval-kinds';
import { useInboxParams } from './use-inbox-params';

const wrapperAt = (entry: string) =>
  function Wrapper({ children }: { children: ReactNode }) {
    return <MemoryRouter initialEntries={[entry]}>{children}</MemoryRouter>;
  };

describe('useInboxParams and the filter race', () => {
  it('two workflow writes before the router shows the first (a transition): the last one stays', () => {
    const [first, second] = [APPROVAL_KINDS[0][0], APPROVAL_KINDS[1][0]];
    const { result } = renderHook(() => ({ inbox: useInboxParams(), location: useLocation() }), { wrapper: wrapperAt('/approvals') });
    act(() => {
      result.current.inbox.setKind(first);
      result.current.inbox.setKind(second);
    });
    expect(new URLSearchParams(result.current.location.search).get('kind')).toBe(second);
    expect(result.current.inbox.kind).toBe(second);
  });

  it('an old ?decidable=0 link is left as it is and read as nothing (the list is always what the reader may decide)', () => {
    const { result } = renderHook(() => ({ inbox: useInboxParams(), location: useLocation() }), { wrapper: wrapperAt('/approvals?decidable=0') });
    expect(Object.keys(result.current.inbox)).toEqual(['kind', 'setKind']);
    act(() => result.current.inbox.setKind(''));
    expect(new URLSearchParams(result.current.location.search).has('kind')).toBe(false);
  });
});
