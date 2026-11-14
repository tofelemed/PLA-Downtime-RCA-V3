import type { TabLink } from '../components/tab-links';
import { consolePath } from '../paths';

/** Each link carries only its own `tab`, so one tab's filters never leak into another (page 56 ruling 2, defect 8). */
export const CONSOLE_TABS: readonly TabLink[] = [
  { key: 'connections', label: 'Connections', to: consolePath('connections'), testId: 'tab-connections' },
  { key: 'quarantine', label: 'Quarantine', to: consolePath('quarantine'), testId: 'tab-quarantine' },
  { key: 'mappings', label: 'Source mappings', to: consolePath('mappings'), testId: 'tab-mappings' },
];
