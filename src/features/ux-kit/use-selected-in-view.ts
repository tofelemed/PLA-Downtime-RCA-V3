import { useEffect, useRef } from 'react';

/**
 * Brings the `aria-current` item of a row that scrolls sideways into view, centred, whenever `key` changes (a phone
 * opened on the last tab or view showed none selected). Only the row scrolls, never the page, so scrollIntoView is
 * not used. The row must be the items' offset parent (`relative`).
 */
export function useSelectedInView<T extends HTMLElement>(key: string) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const row = ref.current;
    const current = row?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!row || !current || typeof row.scrollTo !== 'function') return;
    row.scrollTo({ left: Math.max(0, current.offsetLeft - (row.clientWidth - current.offsetWidth) / 2) });
  }, [key]);
  return ref;
}
