import { Link } from 'react-router-dom';
import { useControlPlace } from '@/features/ux-kit/controls/control-place';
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
 * The RCA list's three tabs as real links, top right in the page header (owner P03 D1, as My work): they work with Back,
 * the keyboard and shared URLs, take the header's control size, and on a phone scroll sideways with the current tab in view.
 */
export function RcaListTabs({ current }: { current: RcaListTab }) {
  const ref = useSelectedInView<HTMLElement>(current);
  const place = useControlPlace();
  return (
    <nav ref={ref} aria-label="RCA analysis tabs" className="relative max-w-full overflow-x-auto">
      <ul className={TAB_ROW_CLASSES.list}>
        {TABS.map(({ tab, label, to, testId }) => (
          <li key={tab} className={TAB_ROW_CLASSES.item}>
            <Link to={to} data-testid={testId} aria-current={tab === current ? 'page' : undefined} className={tabLinkClass(tab === current, place)}>
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
