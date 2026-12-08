import type { TabLink } from '../components/tab-links';
import { connectionPath } from '../paths';

export interface TabDef {
  key: string;
  label: string;
  testId: string;
  /** shown to writers only (a tab whose content is a writer command) */
  writersOnly?: boolean;
}

/**
 * MQTT tabs in work order (page 56 ruling 7, P3 3.10): is it receiving, is the gateway alive, what it sends, how its
 * codes map, what was rejected, which measurements, is the unit ready.
 */
export const MQTT_TAB_DEFS: readonly TabDef[] = [
  { key: 'subscription', label: 'Subscription', testId: 'tab-subscription' },
  { key: 'gateway-health', label: 'Gateway health', testId: 'tab-gateway-health' },
  { key: 'message-types', label: 'Message types', testId: 'tab-message-types' },
  { key: 'code-aliases', label: 'Code aliases', testId: 'tab-code-aliases' },
  { key: 'quarantine', label: 'Quarantine', testId: 'tab-mqtt-quarantine' },
  { key: 'signals', label: 'Signals', testId: 'tab-signals' },
  { key: 'setup', label: 'Setup readiness', testId: 'tab-setup' },
];

/** The tab links of one connection: the first tab's link carries no `tab`, the others theirs. */
export function connectionTabs(connectionId: string, defs: readonly TabDef[], canWrite: boolean): TabLink[] {
  return defs
    .filter((def) => canWrite || !def.writersOnly)
    .map((def, index) => ({ key: def.key, label: def.label, testId: def.testId, to: connectionPath(connectionId, index === 0 ? undefined : def.key) }));
}
