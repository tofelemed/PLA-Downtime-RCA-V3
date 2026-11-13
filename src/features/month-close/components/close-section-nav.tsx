import { Link } from 'react-router-dom';
import { TAB_ROW_CLASSES, tabLinkClass } from '@/features/ux-kit/page-layout/tab-link-class';
import { useSelectedInView } from '@/features/ux-kit/use-selected-in-view';
import { CLOSE_SECTIONS, sectionSearch, type CloseSection } from '../model/close-section';

/**
 * The month close's six sections as links in the shared tab row (page 37 ruling 3): each keeps month, unit and
 * problem; one history entry per click; on a phone one row that scrolls sideways with the current tab in view.
 */
export function CloseSectionNav({ current, params }: { current: CloseSection; params: URLSearchParams }) {
  const ref = useSelectedInView<HTMLElement>(current);
  return (
    <nav ref={ref} aria-label="Month close sections" className={TAB_ROW_CLASSES.nav}>
      <ul className={TAB_ROW_CLASSES.list}>
        {CLOSE_SECTIONS.map(({ value, label }) => (
          <li key={value} className={TAB_ROW_CLASSES.item}>
            <Link to={{ search: sectionSearch(params, value) }} data-testid={`close-tab-${value}`} aria-current={value === current ? 'page' : undefined} className={tabLinkClass(value === current)}>
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
