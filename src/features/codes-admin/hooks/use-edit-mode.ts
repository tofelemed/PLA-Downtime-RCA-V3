import { useCallback } from 'react';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';

/**
 * A record page's edit mode in the URL (`?edit=1`, owner 14 Dec 2026: read first, "Edit" top right): `start` opens the
 * first view in edit mode (the view parameter `tab` dropped), `stop` returns to reading and keeps the view chosen
 * meanwhile (a save that ends after a click on another view must not undo it). History entries are replaced.
 */
export function useEditMode(): { editing: boolean; start: () => void; stop: () => void } {
  const [params, setParams] = useLatestSearchParams();
  const change = useCallback(
    (editing: boolean) =>
      setParams(
        (current) => {
          const copy = new URLSearchParams(current);
          if (editing) {
            copy.delete('tab');
            copy.set('edit', '1');
          } else copy.delete('edit');
          return copy;
        },
        { replace: true },
      ),
    [setParams],
  );
  const start = useCallback(() => change(true), [change]);
  const stop = useCallback(() => change(false), [change]);
  return { editing: params.get('edit') === '1', start, stop };
}
