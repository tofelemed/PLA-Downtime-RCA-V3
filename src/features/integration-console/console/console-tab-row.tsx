import { TabLinkRow } from '../components/tab-link-row';
import type { ConsoleTab } from '../paths';
import { CONSOLE_TABS } from './console-tabs';

/** The console's three tabs in today's order, as links in the shared tab look (page 56 ruling 2). */
export function ConsoleTabRow({ current }: { current: ConsoleTab }) {
  return <TabLinkRow label="Connectivity tabs" tabs={CONSOLE_TABS} current={current} />;
}
