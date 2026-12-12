/**
 * The app's one list of rolling windows (owner P01 D2, 12 Dec 2026): the header window every windowed page reads.
 * A page-only extra (Event Hub's 8 h and shifts) stays on its page.
 */
export const WINDOW_PRESETS = [
  { key: '24h', label: '24 h', hours: 24 },
  { key: '7d', label: '7 days', hours: 168 },
  { key: '30d', label: '30 days', hours: 720 },
  { key: '3m', label: '3 months', hours: 2184 },
  { key: '6m', label: '6 months', hours: 4368 },
  { key: '1y', label: '1 year', hours: 8760 },
] as const;

export type WindowPresetKey = (typeof WINDOW_PRESETS)[number]['key'];

export const DEFAULT_WINDOW_KEY: WindowPresetKey = '30d';

/** The preset of a key, or null when the value names none (a stale URL or stored value). */
export function windowKeyOf(value: string | null | undefined): WindowPresetKey | null {
  return WINDOW_PRESETS.find((preset) => preset.key === value)?.key ?? null;
}

export function windowPresetOf(key: WindowPresetKey) {
  return WINDOW_PRESETS.find((preset) => preset.key === key) ?? WINDOW_PRESETS[2];
}
