import { createContext } from 'react';
import type { WindowPresetKey } from './window-presets';

export interface GlobalWindowApi {
  key: WindowPresetKey;
  /** window lengths stepped back from now (0 = the window ends now) */
  offset: number;
  /** pages that read the window right now; the header shows the control only while one does */
  consumers: number;
  setKey: (key: WindowPresetKey) => void;
  stepBack: () => void;
  stepForward: () => void;
  toNow: () => void;
  register: () => () => void;
}

export const GlobalWindowContext = createContext<GlobalWindowApi | null>(null);
