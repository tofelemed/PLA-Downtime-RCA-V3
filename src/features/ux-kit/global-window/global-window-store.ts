import { createContext } from 'react';
import type { WindowPresetKey } from './window-presets';

/**
 * Production days picked in the header's "Custom range" (owner 13 Dec 2026, round 3): the server's window of the
 * inclusive plant days `start`…`end` (`from` the first day's start, `to` the day after the last, as the plant calendar
 * cuts them, Task 1.8b), and the picked dates themselves (`YYYY-MM-DD`) that the header shows.
 */
export interface CustomWindow {
  from: string;
  to: string;
  start: string;
  end: string;
}

/** The header window as a page reads it: the preset, how far back it is stepped, and a picked range that replaces both. */
export interface GlobalWindow {
  key: WindowPresetKey;
  /** window lengths stepped back from now (0 = the window ends now) */
  offset: number;
  /** the picked production days in force, or null when the preset applies */
  custom: CustomWindow | null;
}

export interface GlobalWindowApi extends GlobalWindow {
  /** pages that read the window right now; the header shows the control only while one does */
  consumers: number;
  /** chooses a preset (it drops a picked range) */
  setKey: (key: WindowPresetKey) => void;
  /** applies picked production days to every page that reads the window */
  setCustom: (custom: CustomWindow) => void;
  /** drops the picked range: the preset applies again */
  clearCustom: () => void;
  stepBack: () => void;
  stepForward: () => void;
  toNow: () => void;
  register: () => () => void;
}

export const GlobalWindowContext = createContext<GlobalWindowApi | null>(null);
