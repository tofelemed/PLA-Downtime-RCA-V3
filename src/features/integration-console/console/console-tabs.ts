import { useLegacyIntakeEnabled } from '@/api/v2/queries/intake-capabilities';
import type { TabLink } from '../components/tab-links';
import { consolePath } from '../paths';

/** Each link carries only its own `tab`, so one tab's filters never leak into another (page 56 ruling 2, defect 8). */
const CONSOLE_TABS: readonly TabLink[] = [
  { key: 'connections', label: 'Connections', to: consolePath('connections'), testId: 'tab-connections' },
  { key: 'quarantine', label: 'Quarantine', to: consolePath('quarantine'), testId: 'tab-quarantine' },
  { key: 'mappings', label: 'Source mappings', to: consolePath('mappings'), testId: 'tab-mappings' },
];

/**
 * The tabs the console shows: "Source mappings" only while the server runs the legacy intake paths (P3 3.2), since
 * source mappings serve only PI and the legacy MQTT kinds (the gateway binds its points as signals). A deep link to
 * the tab still opens it; its backend routes stay on.
 */
export function useConsoleTabs(): readonly TabLink[] {
  const legacyIntake = useLegacyIntakeEnabled();
  return legacyIntake ? CONSOLE_TABS : CONSOLE_TABS.filter((tab) => tab.key !== 'mappings');
}
