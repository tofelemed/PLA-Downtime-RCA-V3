import type { Capabilities } from '@/features/auth/capabilities';

export type AdminTab = 'settings' | 'attributes' | 'branding';

export interface AdminTabSpec {
  key: AdminTab;
  label: string;
  /** who may open the tab; each card inside keeps its own write rule */
  may: (capabilities: Capabilities) => boolean;
}

/**
 * The Admin panel's tabs in work order (page 62 ruling 2, Asks 62.1, 62.3, 62.5): Plant settings for its readers
 * (administrators, plant settings writers, loss accounting drafters and approvers), Custom attributes for
 * administrators and master-data administrators, Branding for super administrators. Status automation is gone.
 */
export const ADMIN_TABS: readonly AdminTabSpec[] = [
  { key: 'settings', label: 'Plant settings', may: (c) => c.canUseAdminPanel || c.canEditLossAccounting || c.canApproveLossAccounting },
  { key: 'attributes', label: 'Custom attributes', may: (c) => c.canAdministerTenant || c.canManageMasterData },
  { key: 'branding', label: 'Branding', may: (c) => c.isSuperAdmin },
];

export function visibleAdminTabs(capabilities: Capabilities): AdminTabSpec[] {
  return ADMIN_TABS.filter((tab) => tab.may(capabilities));
}

/** The tab `?tab=` names when the reader may open it, else the first visible one. */
export function activeAdminTab(param: string | null, tabs: readonly AdminTabSpec[]): AdminTabSpec | undefined {
  return tabs.find((tab) => tab.key === param) ?? tabs[0];
}

/** The tab after `tab` for the foot strip; none after the last visible one. */
export function nextAdminTab(tab: AdminTab, tabs: readonly AdminTabSpec[]): AdminTabSpec | undefined {
  const index = tabs.findIndex((entry) => entry.key === tab);
  return index >= 0 ? tabs[index + 1] : undefined;
}

/** `?tab=` of a tab; a choice of hierarchy level travels with Custom attributes. */
export function adminTabHref(tab: AdminTab, level: string | null): string {
  return tab === 'attributes' && level ? `/admin?tab=attributes&level=${encodeURIComponent(level)}` : `/admin?tab=${tab}`;
}
