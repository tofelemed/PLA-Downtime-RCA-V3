import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { DAY_MS, rollingWindow, urlWindow } from '@/api/v2/queries/time-window';
import type { InstantRange } from '@/features/ux-kit/date-inputs';
import { MAX_TREND_SIGNALS } from './historian-model';

export interface HistorianParams {
  signalIds: string[];
  range: InstantRange;
  setSignalIds: (ids: readonly string[]) => void;
  setRange: (range: InstantRange) => void;
}

/** The trend period of the address in the API's shape (`urlWindow`, R4), else the last 24 hours ending `now`. */
export function rangeFromParams(params: URLSearchParams, now: number = Date.now()): InstantRange {
  return urlWindow(params) ?? rollingWindow(DAY_MS, now);
}

/**
 * The trend in the URL (`?signal=…&signal=…&from=…&to=…`), so a trend can be bookmarked and shared; the
 * period defaults to the last 24 hours (minute-stable, so the cache is hit on revisits).
 */
export function useHistorianParams(): HistorianParams {
  const [params, setParams] = useSearchParams();
  const signalKey = params.getAll('signal').join('|');
  const from = params.get('from');
  const to = params.get('to');
  const signalIds = useMemo(() => (signalKey ? signalKey.split('|').slice(0, MAX_TREND_SIGNALS) : []), [signalKey]);
  const range = useMemo<InstantRange>(() => rangeFromParams(new URLSearchParams({ from: from ?? '', to: to ?? '' })), [from, to]);
  const setSignalIds = useCallback(
    (ids: readonly string[]) =>
      setParams((current) => {
        const copy = new URLSearchParams(current);
        copy.delete('signal');
        for (const id of ids.slice(0, MAX_TREND_SIGNALS)) copy.append('signal', id);
        return copy;
      }),
    [setParams],
  );
  const setRange = useCallback(
    (next: InstantRange) =>
      setParams(
        (current) => {
          const copy = new URLSearchParams(current);
          if (next.from) copy.set('from', next.from);
          if (next.to) copy.set('to', next.to);
          return copy;
        },
        { replace: true },
      ),
    [setParams],
  );
  return { signalIds, range, setSignalIds, setRange };
}
