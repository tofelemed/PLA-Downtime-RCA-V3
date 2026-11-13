import { Link, useLocation } from 'react-router-dom';
import { TAB_ROW_CLASSES, tabLinkClass } from '@/features/ux-kit/page-layout/tab-link-class';
import { useSelectedInView } from '@/features/ux-kit/use-selected-in-view';
import { CASE_SECTIONS, sectionOf, subPathOf } from '../model/case-sections';
import { useCaseWorkspace } from './case-context';

/**
 * The six tabs of an investigation (page 19 ruling 5, Ask 1 A) as real child-route links, so Back and bookmarks work;
 * same labels, paths and test ids, in the one tab look app-wide (`tabLinkClass`, design system §13 rule 7, C-2). Each
 * link keeps the query and the navigation state (the list's query for the band exit). On a phone one row that scrolls
 * sideways, the current tab brought into view. A sub-page marks its tab; the definition marks Overview.
 */
export function CaseNav() {
  const { basePath } = useCaseWorkspace();
  const { pathname, search, state } = useLocation();
  const current = sectionOf(subPathOf(pathname, basePath));
  const ref = useSelectedInView<HTMLElement>(current.testId);
  return (
    <nav ref={ref} aria-label="Investigation sections" className={TAB_ROW_CLASSES.nav}>
      <ul className={TAB_ROW_CLASSES.list}>
        {CASE_SECTIONS.map((section) => {
          const active = section === current;
          return (
            <li key={section.testId} className={TAB_ROW_CLASSES.item}>
              <Link
                to={`${basePath}${section.path}${search}`}
                state={state}
                data-testid={section.testId}
                data-state={active ? 'active' : 'inactive'}
                aria-current={active ? 'page' : undefined}
                className={tabLinkClass(active)}
              >
                {section.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
