import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { APPROVAL_KINDS } from './approval-kinds';
import { useInboxParams } from './use-inbox-params';

const wrapper = ({ children }: { children: ReactNode }) => <MemoryRouter initialEntries={['/approvals']}>{children}</MemoryRouter>;

describe('useInboxParams and the filter race', () => {
  it('a workflow and the decidable switch written before the router shows the first (a transition) both stay', () => {
    const kind = APPROVAL_KINDS[0][0];
    const { result } = renderHook(() => ({ inbox: useInboxParams(), location: useLocation() }), { wrapper });
    act(() => {
      result.current.inbox.setKind(kind);
      result.current.inbox.setDecidable(false);
    });
    const params = new URLSearchParams(result.current.location.search);
    expect(params.get('kind')).toBe(kind);
    expect(params.get('decidable')).toBe('0');
  });
});
