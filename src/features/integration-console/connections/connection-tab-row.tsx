import { useLocation } from 'react-router-dom';
import { PageFootStrip } from '@/features/ux-kit/band';
import { TabLinkRow } from '../components/tab-link-row';
import { nextTabOf, type TabLink } from '../components/tab-links';

export interface ConnectionTabRowProps {
  tabs: readonly TabLink[];
  current: string;
}

/** A connection's tabs as links in the shared tab look, keeping the back target the page was opened with (page 56 ruling 7). */
export function ConnectionTabRow({ tabs, current }: ConnectionTabRowProps) {
  const { state } = useLocation();
  return <TabLinkRow label="Connection tabs" tabs={tabs} current={current} state={state} />;
}

/** "Next: Quarantine →" under a connection tab; none under the last. */
export function ConnectionFootStrip({ tabs, current }: ConnectionTabRowProps) {
  const { state } = useLocation();
  const next = nextTabOf(tabs, current);
  if (!next) return null;
  return <PageFootStrip next={{ to: next.to, label: next.label, state }} />;
}
