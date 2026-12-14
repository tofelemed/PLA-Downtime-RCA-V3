import { Link, useLocation } from 'react-router-dom';
import { TAB_ROW_CLASSES, tabLinkClass } from '@/features/ux-kit/page-layout/tab-link-class';
import { useSelectedInView } from '@/features/ux-kit/use-selected-in-view';
import { CASE_SECTIONS, sectionOf, subPathOf } from '../model/case-sections';
import { useCaseWorkspace } from './case-context';

/**
 * The five tabs of an investigation (owner P03 D8), top right on the header's second line beside the labels, in the
 * header's control size (as My work), as real child-route links so Back and bookmarks work. Each link keeps the query and
 * the navigation state (the list's query for the title's parent link). On a phone the row scrolls sideways.
 */
export function CaseNav() {
  const { basePath } = useCaseWorkspace();
  const { pathname, search, state } = useLocation();
  const current = sectionOf(subPathOf(pathname, basePath));
  const ref = useSelectedInView<HTMLElement>(current.testId);
  return (
    <nav ref={ref} aria-label="Investigation sections" className="relative max-w-full overflow-x-auto">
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
                className={tabLinkClass(active, 'header')}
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
