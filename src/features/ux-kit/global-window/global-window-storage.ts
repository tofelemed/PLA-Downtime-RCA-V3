import type { CustomWindow } from './global-window-store';
import { DEFAULT_WINDOW_KEY, windowKeyOf, type WindowPresetKey } from './window-presets';

const KEY_STORAGE = 'tf.global-window';
const CUSTOM_STORAGE = 'tf.global-window-custom';
const PLANT_STORAGE = 'tf.global-window-plant';
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function read(name: string): string | null {
  try {
    return window.localStorage.getItem(name);
  } catch {
    return null;
  }
}

function write(name: string, value: string | null) {
  try {
    if (value === null) window.localStorage.removeItem(name);
    else window.localStorage.setItem(name, value);
  } catch {
    // private mode or a full store: the window still applies for this session
  }
}

/** The remembered preset, else the default. */
export function storedKey(): WindowPresetKey {
  return windowKeyOf(read(KEY_STORAGE)) ?? DEFAULT_WINDOW_KEY;
}

export function storeKey(key: WindowPresetKey) {
  write(KEY_STORAGE, key);
}

const isInstant = (value: unknown): value is string => typeof value === 'string' && !Number.isNaN(Date.parse(value));
const isDate = (value: unknown): value is string => typeof value === 'string' && ISO_DATE.test(value);

/** A stored picked range, or null when there is none or it is not one (an older or edited value). */
function customOf(value: unknown): CustomWindow | null {
  if (typeof value !== 'object' || value === null) return null;
  const { from, to, start, end } = value as Record<string, unknown>;
  return isInstant(from) && isInstant(to) && isDate(start) && isDate(end) ? { from, to, start, end } : null;
}

/** The remembered picked range (owner 13 Dec 2026: kept like the preset), or null. */
export function storedCustom(): CustomWindow | null {
  const raw = read(CUSTOM_STORAGE);
  if (!raw) return null;
  try {
    return customOf(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function storeCustom(custom: CustomWindow | null) {
  write(CUSTOM_STORAGE, custom ? JSON.stringify(custom) : null);
}

/** The plant the remembered range was picked on (owner 13 Dec 2026: a picked range resets when the plant changes). */
export function storedPlant(): string | null {
  return read(PLANT_STORAGE);
}

export function storePlant(plantId: string) {
  write(PLANT_STORAGE, plantId);
}
