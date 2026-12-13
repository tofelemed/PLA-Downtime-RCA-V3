import { useContext, useEffect } from 'react';
import { GlobalWindowContext, type GlobalWindow, type GlobalWindowApi } from './global-window-store';
import { DEFAULT_WINDOW_KEY } from './window-presets';

/** The header's full control (null outside the provider, e.g. sign-in pages). */
export function useGlobalWindowControl(): GlobalWindowApi | null {
  return useContext(GlobalWindowContext);
}

/**
 * A page that reads the header window: its preset, how far back it is stepped, and the picked production days that
 * replace the preset while set (`custom`). Registering shows the header control while the page is open. Outside the
 * provider (isolated tests) it is the default window ending now.
 */
export function useGlobalWindow(): GlobalWindow {
  const api = useContext(GlobalWindowContext);
  const register = api?.register;
  useEffect(() => (register ? register() : undefined), [register]);
  return { key: api?.key ?? DEFAULT_WINDOW_KEY, offset: api?.offset ?? 0, custom: api?.custom ?? null };
}
