import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, UNSAFE_NavigationContext, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useContext } from 'react';
import { applyParamChange, useLatestSearchParams } from './use-latest-search-params';

const wrapper = ({ children }: { children: ReactNode }) => <MemoryRouter initialEntries={['/page?keep=1']}>{children}</MemoryRouter>;

const withKey = (name: string, value: string) => (current: URLSearchParams) => {
  const next = new URLSearchParams(current);
  next.set(name, value);
  return next;
};

describe('useLatestSearchParams', () => {
  it("react-router's own functional updater starts from the last render, so the first of two quick writes is lost", () => {
    const { result } = renderHook(() => ({ set: useSearchParams()[1], location: useLocation() }), { wrapper });
    act(() => {
      result.current.set(withKey('unit', 'u1'));
      result.current.set(withKey('window', '7d'));
    });
    expect(result.current.location.search).toBe('?keep=1&window=7d');
  });

  it('two writes made before the router shows the first keep both, and every other key', () => {
    const { result } = renderHook(() => ({ set: useLatestSearchParams()[1], location: useLocation() }), { wrapper });
    act(() => {
      result.current.set(withKey('unit', 'u1'));
      result.current.set(withKey('window', '7d'));
    });
    expect(result.current.location.search).toBe('?keep=1&unit=u1&window=7d');
  });

  it('two hooks of one page see each other’s pending write', () => {
    const { result } = renderHook(() => ({ a: useLatestSearchParams()[1], b: useLatestSearchParams()[1], location: useLocation() }), { wrapper });
    act(() => {
      result.current.a(withKey('unit', 'u1'));
      result.current.b(withKey('mode', 'pareto'));
    });
    expect(result.current.location.search).toBe('?keep=1&unit=u1&mode=pareto');
  });

  it('after the address shows, a write starts from it', () => {
    const { result } = renderHook(() => ({ set: useLatestSearchParams()[1], location: useLocation() }), { wrapper });
    act(() => result.current.set(withKey('unit', 'u1')));
    act(() => result.current.set(withKey('unit', 'u2')));
    expect(result.current.location.search).toBe('?keep=1&unit=u2');
  });
});

describe('useLatestSearchParams lifecycle', () => {
  it('Back pressed before a push shows: the next write starts from the address Back went to, not the undone one', () => {
    const { result } = renderHook(() => ({ set: useLatestSearchParams()[1], navigate: useNavigate(), location: useLocation() }), {
      wrapper: ({ children }: { children: ReactNode }) => <MemoryRouter initialEntries={['/page?keep=1', '/page?keep=1&at=2']} initialIndex={1}>{children}</MemoryRouter>,
    });
    act(() => {
      result.current.set(withKey('unit', 'u1'));
      result.current.navigate(-1);
      result.current.set(withKey('window', '7d'));
    });
    const params = new URLSearchParams(result.current.location.search);
    expect(params.get('unit')).toBeNull();
    expect(params.get('at')).toBe('2');
    expect(params.get('window')).toBe('7d');
  });

  it('unmounted before a write shows and mounted again: a write starts from the address shown', () => {
    const first = renderHook(() => useLatestSearchParams()[1], { wrapper });
    act(() => {
      first.result.current(withKey('unit', 'u1'));
      first.unmount();
    });
    const { result } = renderHook(() => ({ set: useLatestSearchParams()[1], location: useLocation() }), { wrapper });
    act(() => result.current.set(withKey('window', '7d')));
    expect(result.current.location.search).toBe('?keep=1&window=7d');
  });
});

describe('useLatestLocation fallback', () => {
  it('a router whose history cannot be read: writes start from the rendered address', () => {
    const Unreadable = ({ children }: { children: ReactNode }) => {
      const context = useContext(UNSAFE_NavigationContext);
      const { go, push, replace, createHref } = context.navigator;
      const navigator = { go, push, replace, createHref };
      return <UNSAFE_NavigationContext.Provider value={{ ...context, navigator }}>{children}</UNSAFE_NavigationContext.Provider>;
    };
    const { result } = renderHook(() => ({ set: useLatestSearchParams()[1], location: useLocation() }), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <MemoryRouter initialEntries={['/page?keep=1']}>
          <Unreadable>{children}</Unreadable>
        </MemoryRouter>
      ),
    });
    act(() => result.current.set(withKey('unit', 'u1')));
    expect(result.current.location.search).toBe('?keep=1&unit=u1');
  });
});

describe('applyParamChange', () => {
  it('takes only the keys the control changed (set, replaced, removed; repeated keys too)', () => {
    const latest = new URLSearchParams('unit=u1&window=24h&signal=a&signal=b&drop=x');
    const before = new URLSearchParams('window=24h&signal=a&drop=x');
    const after = new URLSearchParams('window=7d&signal=c&signal=d');
    expect(applyParamChange(latest, before, after).toString()).toBe('unit=u1&window=7d&signal=c&signal=d');
  });
});
