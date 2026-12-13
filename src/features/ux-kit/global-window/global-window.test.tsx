import { act, render, renderHook, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { GlobalWindowProvider } from './global-window-context';
import { useGlobalWindow, useGlobalWindowControl } from './use-global-window';
import { customRangeText, windowEnd, windowSignature } from './window-range';

const PICKED = { from: '2026-11-12T02:30:00.000Z', to: '2026-11-21T02:30:00.000Z', start: '2026-11-12', end: '2026-11-20' };

const wrapper = (entry = '/dashboard') =>
  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <MemoryRouter initialEntries={[entry]}>
        <GlobalWindowProvider>{children}</GlobalWindowProvider>
      </MemoryRouter>
    );
  };

function Search() {
  return <span data-testid="search">{useLocation().search}</span>;
}

describe('global window (owner P01 D2)', () => {
  beforeEach(() => window.localStorage.clear());

  it('defaults to 30 days ending now and remembers a change across visits', () => {
    const { result, unmount } = renderHook(() => ({ page: useGlobalWindow(), control: useGlobalWindowControl() }), { wrapper: wrapper() });
    expect(result.current.page).toEqual({ key: '30d', offset: 0, custom: null });
    act(() => result.current.control?.setKey('1y'));
    expect(result.current.page.key).toBe('1y');
    unmount();
    const again = renderHook(() => useGlobalWindow(), { wrapper: wrapper() });
    expect(again.result.current.key).toBe('1y');
  });

  it("a shared link's ?window= wins, and a header change drops it from the URL", () => {
    const { result } = renderHook(
      () => ({ page: useGlobalWindow(), control: useGlobalWindowControl() }),
      {
        wrapper: ({ children }) => (
          <MemoryRouter initialEntries={['/dashboard?window=7d&units=u1']}>
            <GlobalWindowProvider>
              {children}
              <Search />
            </GlobalWindowProvider>
          </MemoryRouter>
        ),
      },
    );
    expect(result.current.page.key).toBe('7d');
    act(() => result.current.control?.setKey('3m'));
    expect(result.current.page.key).toBe('3m');
    expect(screen.getByTestId('search').textContent).toBe('?units=u1');
  });

  it('a custom range applies to every reader and is remembered; choosing a preset drops it (owner 13 Dec, round 3)', () => {
    const { result, unmount } = renderHook(() => ({ page: useGlobalWindow(), control: useGlobalWindowControl() }), { wrapper: wrapper() });
    act(() => result.current.control?.setCustom(PICKED));
    expect(result.current.page.custom).toEqual(PICKED);
    unmount();
    const again = renderHook(() => ({ page: useGlobalWindow(), control: useGlobalWindowControl() }), { wrapper: wrapper() });
    expect(again.result.current.page.custom).toEqual(PICKED);
    act(() => again.result.current.control?.setKey('7d'));
    expect(again.result.current.page).toEqual({ key: '7d', offset: 0, custom: null });
    expect(window.localStorage.getItem('tf.global-window-custom')).toBeNull();
  });

  it('clearing the custom range puts the remembered preset back; a stored value that is not a range is ignored', () => {
    window.localStorage.setItem('tf.global-window', '1y');
    window.localStorage.setItem('tf.global-window-custom', JSON.stringify({ from: 'x', to: 'y', start: 'a', end: 'b' }));
    const { result } = renderHook(() => ({ page: useGlobalWindow(), control: useGlobalWindowControl() }), { wrapper: wrapper() });
    expect(result.current.page.custom).toBeNull();
    act(() => result.current.control?.setCustom(PICKED));
    act(() => result.current.control?.clearCustom());
    expect(result.current.page).toEqual({ key: '1y', offset: 0, custom: null });
  });

  it('counts the pages that read it, so the header shows the control only then', () => {
    const control = renderHook(() => useGlobalWindowControl(), { wrapper: wrapper() });
    expect(control.result.current?.consumers).toBe(0);
    function Reader() {
      useGlobalWindow();
      return null;
    }
    function Probe() {
      const api = useGlobalWindowControl();
      return <span data-testid="count">{api?.consumers}</span>;
    }
    render(
      <MemoryRouter>
        <GlobalWindowProvider>
          <Reader />
          <Probe />
        </GlobalWindowProvider>
      </MemoryRouter>,
    );
    expect(screen.getByTestId('count').textContent).toBe('1');
  });

  it('steps back and forward by whole windows, never past now', () => {
    const { result } = renderHook(() => ({ page: useGlobalWindow(), control: useGlobalWindowControl() }), { wrapper: wrapper() });
    act(() => result.current.control?.stepForward());
    expect(result.current.page.offset).toBe(0);
    act(() => result.current.control?.stepBack());
    act(() => result.current.control?.stepBack());
    expect(result.current.page.offset).toBe(2);
    act(() => result.current.control?.toNow());
    expect(result.current.page.offset).toBe(0);
  });
});

describe('window range', () => {
  const now = Date.parse('2026-12-12T05:29:00.000Z');
  it('ends a whole window length earlier per step back', () => {
    expect(now - windowEnd('7d', 1, now)).toBe(7 * 24 * 3_600_000);
    expect(windowEnd('7d', 0, now)).toBe(now);
  });
  it('a custom range reads as its picked plant days, and each window has its own signature', () => {
    expect(customRangeText(PICKED, {})).toBe('12 – 20 Nov 2026');
    expect(windowSignature({ key: '7d', offset: 0, custom: null })).not.toBe(windowSignature({ key: '7d', offset: 0, custom: PICKED }));
    expect(windowSignature({ key: '7d', offset: 0, custom: null })).not.toBe(windowSignature({ key: '30d', offset: 0, custom: null }));
  });
});
