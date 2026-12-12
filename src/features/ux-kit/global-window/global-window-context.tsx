import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { GlobalWindowContext, type GlobalWindowApi } from './global-window-store';
import { DEFAULT_WINDOW_KEY, windowKeyOf, type WindowPresetKey } from './window-presets';

const STORAGE_KEY = 'tf.global-window';
const URL_PARAM = 'window';


function storedKey(): WindowPresetKey {
  try {
    return windowKeyOf(window.localStorage.getItem(STORAGE_KEY)) ?? DEFAULT_WINDOW_KEY;
  } catch {
    return DEFAULT_WINDOW_KEY;
  }
}

function store(key: WindowPresetKey) {
  try {
    window.localStorage.setItem(STORAGE_KEY, key);
  } catch {
    // private mode or a full store: the window still applies for this session
  }
}

/** A shared link's `?window=` wins once it is opened: the header takes it over (owner P01 D2). */
function useUrlWindow(apply: (key: WindowPresetKey) => void) {
  const { search } = useLocation();
  useEffect(() => {
    const fromUrl = windowKeyOf(new URLSearchParams(search).get(URL_PARAM));
    if (fromUrl) apply(fromUrl);
  }, [search, apply]);
}

/**
 * The header time window (owner P01 D2, 12 Dec 2026): one rolling preset for every windowed page, remembered across
 * pages and visits. A page's own range overrides it on that page only; a header change drops a `?window=` the URL
 * carried, so the header and the page never disagree.
 */
export function GlobalWindowProvider({ children }: { children: ReactNode }) {
  const [key, setKeyState] = useState<WindowPresetKey>(storedKey);
  const [offset, setOffset] = useState(0);
  const [consumers, setConsumers] = useState(0);
  const location = useLocation();
  const navigate = useNavigate();
  const adopt = useCallback((next: WindowPresetKey) => {
    setKeyState(next);
    store(next);
  }, []);
  useUrlWindow(adopt);
  const setKey = useCallback(
    (next: WindowPresetKey) => {
      adopt(next);
      setOffset(0);
      const params = new URLSearchParams(location.search);
      if (!params.has(URL_PARAM)) return;
      params.delete(URL_PARAM);
      const search = params.toString();
      navigate({ pathname: location.pathname, search: search ? `?${search}` : '', hash: location.hash }, { replace: true });
    },
    [adopt, location.search, location.pathname, location.hash, navigate],
  );
  const register = useCallback(() => {
    setConsumers((n) => n + 1);
    return () => setConsumers((n) => n - 1);
  }, []);
  const api = useMemo<GlobalWindowApi>(
    () => ({
      key,
      offset,
      consumers,
      setKey,
      stepBack: () => setOffset((n) => n + 1),
      stepForward: () => setOffset((n) => Math.max(0, n - 1)),
      toNow: () => setOffset(0),
      register,
    }),
    [key, offset, consumers, setKey, register],
  );
  return <GlobalWindowContext.Provider value={api}>{children}</GlobalWindowContext.Provider>;
}
