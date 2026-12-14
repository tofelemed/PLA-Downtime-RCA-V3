import { AreaTabs } from '@/features/ux-kit/page-layout/area-tabs';
import type { ConsoleTab } from '../paths';
import { CONSOLE_TABS } from './console-tabs';

/** The console's tabs as links, top right in the page header (owner 14 Dec 2026). */
export function ConsoleTabRow({ current }: { current: ConsoleTab }) {
  return <AreaTabs inHeader label="Connectivity tabs" tabs={CONSOLE_TABS} current={current} />;
}
