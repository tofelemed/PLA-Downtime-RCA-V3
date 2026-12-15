import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { useEditMode } from './use-edit-mode';

const wrapperAt = (address: string) =>
  function Wrapper({ children }: { children: ReactNode }) {
    return <MemoryRouter initialEntries={[address]}>{children}</MemoryRouter>;
  };

const useProbe = () => ({ edit: useEditMode(), search: useLocation().search });

describe('useEditMode', () => {
  it('start opens the first view in edit mode: the view parameter is dropped', () => {
    const { result } = renderHook(useProbe, { wrapper: wrapperAt('/codes/c1?tab=versions') });
    act(() => result.current.edit.start());
    expect(result.current.edit.editing).toBe(true);
    expect(result.current.search).toBe('?edit=1');
  });

  it('stop leaves edit mode and keeps a view chosen meanwhile (a save ending after a click on Versions)', () => {
    const { result } = renderHook(useProbe, { wrapper: wrapperAt('/codes/c1?edit=1&tab=versions') });
    act(() => result.current.edit.stop());
    expect(result.current.edit.editing).toBe(false);
    expect(result.current.search).toBe('?tab=versions');
  });
});
