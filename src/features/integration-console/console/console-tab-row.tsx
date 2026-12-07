import { TabLinkRow } from '../components/tab-link-row';
import type { ConsoleTab } from '../paths';
import { useConsoleTabs } from './console-tabs';

/** The console's tabs in today's order, as links in the shared tab look (page 56 ruling 2). */
export function ConsoleTabRow({ current }: { current: ConsoleTab }) {
  const tabs = useConsoleTabs();
  return <TabLinkRow label="Connectivity tabs" tabs={tabs} current={current} />;
}
