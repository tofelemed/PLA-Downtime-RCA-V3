import { useMemo, useState } from 'react';
import { urlWindow } from '@/api/v2/queries/time-window';
import { presetBounds, useGlobalWindow, usePlantMonthClock } from '@/features/ux-kit/global-window';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';

export interface AuditWindowState {
  /** the entry time window the list, the counts, the export and the work summary ask for (half-open, UTC instants) */
  window: { from: string; to: string };
  /** the address names its own `from` / `to` (an older link, the Reports activity redirect): it overrides the header window */
  fromLink: boolean;
  /** drops the address's dates: the header window applies again */
  clearLink: () => void;
}

/**
 * The audit log's window (owner 14 Dec 2026: no date fields on the page): the header window — its Custom range, or its
 * preset ending when the page opened (month presets whole plant months) — unless the address still names `from` / `to`,
 * which then apply until cleared ("Clear dates ×").
 */
export function useAuditWindow(timeZone: string): AuditWindowState {
  const [params, setParams] = useLatestSearchParams();
  const [openedAt] = useState(() => Date.now());
  const { key, offset, custom } = useGlobalWindow();
  const clock = usePlantMonthClock();
  const header = useMemo(() => (custom ? { from: custom.from, to: custom.to } : presetBounds({ key, offset }, openedAt, clock)), [custom, key, offset, openedAt, clock]);
  const linked = urlWindow(params, timeZone);
  const clearLink = () =>
    setParams((current) => {
      const next = new URLSearchParams(current);
      next.delete('from');
      next.delete('to');
      return next;
    }, { replace: true });
  return { window: linked ?? header, fromLink: linked !== null, clearLink };
}
