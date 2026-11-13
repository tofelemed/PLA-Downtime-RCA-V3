import { Link } from 'react-router-dom';
import { TAB_ROW_CLASSES, tabLinkClass } from '@/features/ux-kit/page-layout/tab-link-class';
import { useSelectedInView } from '@/features/ux-kit/use-selected-in-view';
import { DEFAULT_ACTION_FILTERS, paramsFromActionFilters } from '../model/action-queue-filters';

export type RcaListTab = 'cases' | 'actions' | 'recommended';

/** Actions opens at its defaults (Mine), as the tab switch did before (page 18 ruling 2). */
const ACTIONS_HREF = `/rca?${new URLSearchParams(paramsFromActionFilters(DEFAULT_ACTION_FILTERS)).toString()}`;

const TABS: readonly { tab: RcaListTab; label: string; to: string; testId: string }[] = [
  { tab: 'cases', label: 'Investigations', to: '/rca', testId: 'tab-cases' },
  { tab: 'actions', label: 'Actions', to: ACTIONS_HREF, testId: 'tab-action-queue' },
  { tab: 'recommended', label: 'Recommended', to: '/rca?tab=recommended', testId: 'tab-recommended' },
];

/**
 * The RCA list's three tabs as real links (page 18 ruling 2, Ask 2), in page 10's tab look (C-2): they work with Back,
 * the keyboard and shared URLs; on a phone one row that scrolls sideways, the current tab brought into view.
 */
export function RcaListTabs({ current }: { current: RcaListTab }) {
  const ref = useSelectedInView<HTMLElement>(current);
  return (
    <nav ref={ref} aria-label="RCA analysis tabs" className={TAB_ROW_CLASSES.nav}>
      <ul className={TAB_ROW_CLASSES.list}>
        {TABS.map(({ tab, label, to, testId }) => (
          <li key={tab} className={TAB_ROW_CLASSES.item}>
            <Link to={to} data-testid={testId} aria-current={tab === current ? 'page' : undefined} className={tabLinkClass(tab === current)}>
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
