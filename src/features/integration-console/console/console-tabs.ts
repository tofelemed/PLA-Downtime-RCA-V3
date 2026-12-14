import type { AreaTab } from '@/features/ux-kit/page-layout/area-tabs';
import { consolePath } from '../paths';

/**
 * The console's tabs, top right in the header (owner 14 Dec 2026). Each link carries only its own `tab`, so one tab's
 * filters never leak into another (page 56 ruling 2, defect 8). The "Source mappings" tab went with source mappings
 * (P8 8.1d): an old `?tab=mappings` link opens Connections. Quarantine was renamed Rejected messages (12 Dec 2026): an
 * old `?tab=quarantine` link opens it.
 */
export const CONSOLE_TABS: readonly AreaTab[] = [
  { key: 'connections', label: 'Connections', to: consolePath('connections'), testId: 'tab-connections' },
  { key: 'rejected', label: 'Rejected messages', to: consolePath('rejected'), testId: 'tab-rejected' },
];
