import type { TabLink } from '../components/tab-links';
import { connectionPath } from '../paths';

export interface TabDef {
  key: string;
  label: string;
  testId: string;
  /** shown to writers only (PI diagnostics and discovery are writer commands) */
  writersOnly?: boolean;
}

/** MQTT tabs in work order (page 56 ruling 7): is it receiving, what was rejected, what is read, which measurements, is the unit ready. */
export const MQTT_TAB_DEFS: readonly TabDef[] = [
  { key: 'subscription', label: 'Subscription', testId: 'tab-subscription' },
  { key: 'quarantine', label: 'Quarantine', testId: 'tab-mqtt-quarantine' },
  { key: 'profile', label: 'Message profile', testId: 'tab-profile' },
  { key: 'signals', label: 'Signals', testId: 'tab-signals' },
  { key: 'setup', label: 'Setup readiness', testId: 'tab-setup' },
];

/** PI tabs in their UX06 order; Diagnostics and Discovery and mapping for writers only, as before. */
export const PI_TAB_DEFS: readonly TabDef[] = [
  { key: 'stages', label: 'Stages', testId: 'tab-stages' },
  { key: 'diagnostics', label: 'Diagnostics', testId: 'tab-diagnostics', writersOnly: true },
  { key: 'discovery', label: 'Discovery and mapping', testId: 'tab-discovery', writersOnly: true },
  { key: 'jobs', label: 'Jobs and replay', testId: 'tab-jobs' },
  { key: 'signals', label: 'Signals', testId: 'tab-signals' },
];

/** The tab links of one connection: the first tab's link carries no `tab`, the others theirs. */
export function connectionTabs(connectionId: string, defs: readonly TabDef[], canWrite: boolean): TabLink[] {
  return defs
    .filter((def) => canWrite || !def.writersOnly)
    .map((def, index) => ({ key: def.key, label: def.label, testId: def.testId, to: connectionPath(connectionId, index === 0 ? undefined : def.key) }));
}
