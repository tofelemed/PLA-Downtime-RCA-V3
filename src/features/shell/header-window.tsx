import { useEffect, useState } from 'react';
import { useGlobalWindowControl, WINDOW_PRESETS, type GlobalWindowApi, windowEnd, windowKeyOf, windowRangeText } from '@/features/ux-kit/global-window';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';
import { useCalendarPreference } from '@/lib/dates';
import { UiIcon } from '@/lib/icons';
import { cn } from '@/lib/utils';

const MINUTE_MS = 60_000;
const CONTROL = 'h-8 rounded-md border border-border-strong bg-card text-[13px] text-foreground max-md:h-10';
const STEP = 'grid h-full w-7 place-items-center text-muted-foreground hover:bg-surface-hover hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring';

/** The clock the range text reads: the minute, so an open page's range moves on with its figures. */
function useMinute(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), MINUTE_MS);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

/**
 * The header time window (owner P01 D2, D7): the preset, ‹ range › to step a window length back or forward, and the
 * plant zone named once. Shown only while a page that reads the window is open.
 */
export function HeaderWindow() {
  const api = useGlobalWindowControl();
  if (!api || api.consumers <= 0) return null;
  return <WindowControl api={api} />;
}

/** The control itself: it reads the plant clock only while it is shown. */
function WindowControl({ api }: { api: GlobalWindowApi }) {
  const zone = usePlantTimezone();
  const pref = useCalendarPreference();
  const now = useMinute();
  const end = windowEnd(api.key, api.offset, now);
  const range = zone.source === 'loading' ? null : windowRangeText(api.key, end, { timeZone: zone.timezone, ...pref });
  return (
    <div className="flex min-w-0 items-center gap-2" data-testid="header-window">
      <select
        aria-label="Time window"
        className={cn(CONTROL, 'cursor-pointer px-2.5')}
        value={api.key}
        onChange={(event) => {
          const next = windowKeyOf(event.target.value);
          if (next) api.setKey(next);
        }}
      >
        {WINDOW_PRESETS.map((preset) => (
          <option key={preset.key} value={preset.key}>
            {preset.label}
          </option>
        ))}
      </select>
      <div className={cn(CONTROL, 'hidden items-stretch overflow-hidden lg:flex')}>
        <button type="button" className={STEP} aria-label="Earlier window" onClick={api.stepBack}>
          <UiIcon.previous className="h-4 w-4" aria-hidden />
        </button>
        <span className="flex items-center whitespace-nowrap border-x px-2.5" data-testid="header-window-range">
          {range ?? '…'}
        </span>
        <button type="button" className={STEP} aria-label="Later window" disabled={api.offset === 0} title={api.offset === 0 ? 'The window already ends now' : undefined} onClick={api.stepForward}>
          <UiIcon.next className="h-4 w-4" aria-hidden />
        </button>
      </div>
      {api.offset > 0 && (
        <button type="button" className={cn(CONTROL, 'hidden bg-surface-raised px-3 font-medium hover:bg-surface-hover lg:block')} onClick={api.toNow}>
          Now
        </button>
      )}
      {zone.source !== 'loading' && (
        <span className="hidden whitespace-nowrap text-xs text-muted-foreground xl:inline" data-testid="header-window-zone">
          {zone.source === 'plant' ? zone.timezone : 'UTC (plant zone not set)'}
        </span>
      )}
    </div>
  );
}
