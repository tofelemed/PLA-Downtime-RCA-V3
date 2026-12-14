import { useMemo, useState } from 'react';
import type { StandbyWindow } from '@/api/v2/queries/reliability-standby';
import { presetBounds, useGlobalWindow, usePlantMonthClock } from '@/features/ux-kit/global-window';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { windowFromParams } from '../shared/use-plant-window';

export interface StandbyWindowState {
  window: StandbyWindow;
  /** the address names its own `from` / `to` (an older link): it overrides the header window on this page */
  fromLink: boolean;
  /** drops the address's dates: the header window applies again */
  clearLink: () => void;
}

/**
 * The window of the standby measures and log (owner 14 Dec 2026: the page has no date fields of its own): the header
 * window — its custom range, or its preset ending when the page opened (month presets whole plant months) — unless the
 * address still names `from` / `to`, which then apply until cleared.
 */
export function useStandbyWindow(timeZone: string): StandbyWindowState {
  const [params, setParams] = useLatestSearchParams();
  const [openedAt] = useState(() => Date.now());
  const { key, offset, custom } = useGlobalWindow();
  const clock = usePlantMonthClock();
  const header = useMemo(() => (custom ? { from: custom.from, to: custom.to } : presetBounds({ key, offset }, openedAt, clock)), [custom, key, offset, openedAt, clock]);
  const linked = windowFromParams(params, timeZone);
  const clearLink = () =>
    setParams((current) => {
      const next = new URLSearchParams(current);
      next.delete('from');
      next.delete('to');
      return next;
    }, { replace: true });
  return { window: linked ?? header, fromLink: linked !== null, clearLink };
}
