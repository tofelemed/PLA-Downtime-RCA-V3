import { useContext, useEffect } from 'react';
import { GlobalWindowContext, type GlobalWindowApi } from './global-window-store';
import { DEFAULT_WINDOW_KEY, type WindowPresetKey } from './window-presets';

/** The header's full control (null outside the provider, e.g. sign-in pages). */
export function useGlobalWindowControl(): GlobalWindowApi | null {
  return useContext(GlobalWindowContext);
}

/**
 * A page that reads the header window: its preset and how far back it is stepped. Registering shows the header
 * control while the page is open. Outside the provider (isolated tests) it is the default window ending now.
 */
export function useGlobalWindow(): { key: WindowPresetKey; offset: number } {
  const api = useContext(GlobalWindowContext);
  const register = api?.register;
  useEffect(() => (register ? register() : undefined), [register]);
  return { key: api?.key ?? DEFAULT_WINDOW_KEY, offset: api?.offset ?? 0 };
}
