import { Link } from 'react-router-dom';
import { TAB_ROW_CLASSES, tabLinkClass } from '@/features/ux-kit/page-layout/tab-link-class';
import { useSelectedInView } from '@/features/ux-kit/use-selected-in-view';
import type { TabLink } from './tab-links';

export interface TabLinkRowProps {
  /** the nav's accessible name ("Connectivity tabs") */
  label: string;
  tabs: readonly TabLink[];
  current: string;
  /** opt-in: navigation state each link carries (the back target an object page was opened with) */
  state?: unknown;
}

/**
 * The Integration pages' tabs as links in the shared tab look (page 56 ruling 2, design system §13 rule 7): one row
 * that works with Back and shared URLs, scrolls sideways on a phone and brings the current tab into view.
 */
export function TabLinkRow({ label, tabs, current, state }: TabLinkRowProps) {
  const ref = useSelectedInView<HTMLElement>(current);
  return (
    <nav ref={ref} aria-label={label} className={TAB_ROW_CLASSES.nav}>
      <ul className={TAB_ROW_CLASSES.list}>
        {tabs.map((tab) => (
          <li key={tab.key} className={TAB_ROW_CLASSES.item}>
            <Link to={tab.to} state={state} data-testid={tab.testId} aria-current={tab.key === current ? 'page' : undefined} className={tabLinkClass(tab.key === current)}>
              {tab.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
