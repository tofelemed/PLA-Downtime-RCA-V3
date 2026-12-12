import { useLocation } from 'react-router-dom';
import { TabLinkRow } from '../components/tab-link-row';
import type { TabLink } from '../components/tab-links';

export interface ConnectionTabRowProps {
  tabs: readonly TabLink[];
  current: string;
}

/** A connection's tabs as links in the shared tab look, keeping the back target the page was opened with (page 56 ruling 7). */
export function ConnectionTabRow({ tabs, current }: ConnectionTabRowProps) {
  const { state } = useLocation();
  return <TabLinkRow label="Connection tabs" tabs={tabs} current={current} state={state} />;
}
