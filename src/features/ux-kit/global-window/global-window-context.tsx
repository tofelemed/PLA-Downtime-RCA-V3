import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useOptionalPlantSelection } from '@/contexts/plant-selection-context-value';
import { storeCustom, storedCustom, storedKey, storeKey, storedPlant, storePlant } from './global-window-storage';
import { GlobalWindowContext, type CustomWindow, type GlobalWindowApi } from './global-window-store';
import { windowKeyOf, type WindowPresetKey } from './window-presets';

const URL_PARAM = 'window';

/** A shared link's `?window=` wins once it is opened: the header takes it over (owner P01 D2). */
function useUrlWindow(apply: (key: WindowPresetKey) => void) {
  const { search } = useLocation();
  useEffect(() => {
    const fromUrl = windowKeyOf(new URLSearchParams(search).get(URL_PARAM));
    if (fromUrl) apply(fromUrl);
  }, [search, apply]);
}

/** Drops a `?window=` the URL carried, so a header change is not undone by the link's preset. */
function useDropUrlWindow(): () => void {
  const location = useLocation();
  const navigate = useNavigate();
  return useCallback(() => {
    const params = new URLSearchParams(location.search);
    if (!params.has(URL_PARAM)) return;
    params.delete(URL_PARAM);
    const search = params.toString();
    navigate({ pathname: location.pathname, search: search ? `?${search}` : '', hash: location.hash }, { replace: true });
  }, [location.search, location.pathname, location.hash, navigate]);
}

/** The preset and the picked range, remembered across pages and visits; choosing either drops the other. */
function useWindowChoice() {
  const [key, setKeyState] = useState<WindowPresetKey>(storedKey);
  const [custom, setCustomState] = useState<CustomWindow | null>(storedCustom);
  const adopt = useCallback((next: WindowPresetKey) => {
    setKeyState(next);
    storeKey(next);
    setCustomState(null);
    storeCustom(null);
  }, []);
  const pick = useCallback((next: CustomWindow | null) => {
    setCustomState(next);
    storeCustom(next);
  }, []);
  return { key, custom, adopt, pick };
}

/** A range picked on one plant does not carry over to another (owner 13 Dec 2026): a plant change clears it. */
function useResetOnPlantChange(pick: (next: CustomWindow | null) => void) {
  const plants = useOptionalPlantSelection();
  const plantId = plants?.selection?.tenant?.id ?? null;
  const loading = plants?.loading ?? true;
  useEffect(() => {
    if (loading || !plantId) return;
    const before = storedPlant();
    if (before === plantId) return;
    if (before !== null) pick(null);
    storePlant(plantId);
  }, [plantId, loading, pick]);
}

/**
 * The header time window (owner P01 D2, 12 Dec 2026): one rolling preset for every windowed page, or production days
 * picked in "Custom range" (owner 13 Dec 2026, round 3), remembered across pages and visits. A URL's own range
 * overrides it on that page only; a header change drops a `?window=` the URL carried, so the header and the page never
 * disagree.
 */
export function GlobalWindowProvider({ children }: { children: ReactNode }) {
  const { key, custom, adopt, pick } = useWindowChoice();
  const [offset, setOffset] = useState(0);
  const [consumers, setConsumers] = useState(0);
  const dropUrlWindow = useDropUrlWindow();
  useUrlWindow(adopt);
  useResetOnPlantChange(pick);
  const setKey = useCallback(
    (next: WindowPresetKey) => {
      adopt(next);
      setOffset(0);
      dropUrlWindow();
    },
    [adopt, dropUrlWindow],
  );
  const setCustom = useCallback(
    (next: CustomWindow) => {
      pick(next);
      setOffset(0);
      dropUrlWindow();
    },
    [pick, dropUrlWindow],
  );
  const clearCustom = useCallback(() => pick(null), [pick]);
  const register = useCallback(() => {
    setConsumers((n) => n + 1);
    return () => setConsumers((n) => n - 1);
  }, []);
  const api = useMemo<GlobalWindowApi>(
    () => ({
      key,
      offset,
      custom,
      consumers,
      setKey,
      setCustom,
      clearCustom,
      stepBack: () => setOffset((n) => n + 1),
      stepForward: () => setOffset((n) => Math.max(0, n - 1)),
      toNow: () => setOffset(0),
      register,
    }),
    [key, offset, custom, consumers, setKey, setCustom, clearCustom, register],
  );
  return <GlobalWindowContext.Provider value={api}>{children}</GlobalWindowContext.Provider>;
}
