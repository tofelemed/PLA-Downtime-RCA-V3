import { Link } from 'react-router-dom';
import { useControlPlace } from '@/features/ux-kit/controls/control-place';
import { TAB_ROW_CLASSES, tabLinkClass } from '@/features/ux-kit/page-layout/tab-link-class';
import { useSelectedInView } from '@/features/ux-kit/use-selected-in-view';
import { myWorkHref, type MyWorkTab, type MyWorkTabEntry } from './my-work-tabs';

export interface MyWorkTabRowProps {
  tabs: readonly MyWorkTabEntry[];
  current: MyWorkTab;
  /** the reader's first tab: its link is the bare `/my-queue` */
  first: MyWorkTab;
}

/**
 * My work's tabs as real links in the shared tab look, top right in the page header (owner 13 Dec 2026) (page 36 ruling 2, design system §13 rule 7): they work with Back,
 * the keyboard and shared URLs; on a phone one row that scrolls sideways, the current tab brought into view. In the
 * header they are the header's control size (owner 14 Dec 2026).
 */
export function MyWorkTabRow({ tabs, current, first }: MyWorkTabRowProps) {
  const ref = useSelectedInView<HTMLElement>(current);
  const place = useControlPlace();
  return (
    <nav ref={ref} aria-label="My work tabs" className="relative max-w-full overflow-x-auto">
      <ul className={TAB_ROW_CLASSES.list}>
        {tabs.map(({ key, label }) => (
          <li key={key} className={TAB_ROW_CLASSES.item}>
            <Link to={myWorkHref(key, first)} data-testid={`my-work-tab-${key}`} aria-current={key === current ? 'page' : undefined} className={tabLinkClass(key === current, place)}>
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
