import { useGlobalWindowControl, WINDOW_PRESETS, type GlobalWindowApi, windowKeyOf } from '@/features/ux-kit/global-window';
import { HeaderCustomRange } from './header-custom-range';

const SELECT = 'h-8 cursor-pointer rounded-md border border-border-strong bg-card px-2.5 text-[13px] text-foreground max-md:h-10';

/**
 * The header time window (owner P01 D2; owner 13 Dec 2026, round 3): the preset and "Custom range" — production days
 * picked from a calendar that every windowed page then reads, like a preset. Shown only while a page that reads the
 * window is open, from 640 px (a phone header has no room; the remembered window still applies).
 */
export function HeaderWindow() {
  const api = useGlobalWindowControl();
  if (!api || api.consumers <= 0) return null;
  return <WindowControl api={api} />;
}

/** The preset select: while a picked range is in force it names none, so any preset can be chosen to go back. */
function PresetSelect({ api }: { api: GlobalWindowApi }) {
  return (
    <select
      aria-label="Time window"
      className={SELECT}
      value={api.custom ? '' : api.key}
      onChange={(event) => {
        const next = windowKeyOf(event.target.value);
        if (next) api.setKey(next);
      }}
    >
      {api.custom && (
        <option value="" disabled hidden>
          Window
        </option>
      )}
      {WINDOW_PRESETS.map((preset) => (
        <option key={preset.key} value={preset.key}>
          {preset.label}
        </option>
      ))}
    </select>
  );
}

function WindowControl({ api }: { api: GlobalWindowApi }) {
  return (
    <div className="hidden shrink-0 items-center gap-2 sm:flex" data-testid="header-window">
      <PresetSelect api={api} />
      <HeaderCustomRange custom={api.custom} onApply={api.setCustom} onClear={api.clearCustom} />
    </div>
  );
}
