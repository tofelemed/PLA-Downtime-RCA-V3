import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { useOverflowEdges, type OverflowEdges } from '../data-table/use-overflow-edges';
import { useSelectedInView } from '../use-selected-in-view';
import { TAB_ROW_CLASSES, TAB_ROW_EDGE_CLASSES, tabLinkClass } from './tab-link-class';

/** One page of a Setup area: a list page, or a tab of one kept in the query (`/finance?tab=fx`). */
export interface AreaTab {
  key: string;
  label: string;
  to: string;
  testId?: string;
}

export interface AreaTabsProps {
  tabs: readonly AreaTab[];
  /** key of the highlighted tab: the list page, or on a sub-page the list its record belongs to */
  current: string | null;
  /**
   * opt-in (pages 43–63 C-2): a link at the row's far end, outside the tabs (e.g. Valuation's "Valuation rates ↗");
   * the row and the link then share one bottom rule
   */
  end?: ReactNode;
  /**
   * opt-in (page 51 S2): show the row even with one tab — on a refusal page the one page of the area the reader may
   * open is the way on
   */
  showSingle?: boolean;
}

/** `data-more-start` / `data-more-end` on the side of an overflowing row that has more tabs (UI review 47.8). */
function edgeAttributes(edges: OverflowEdges) {
  return {
    'data-more-start': edges.overflowing && !edges.atStart ? '' : undefined,
    'data-more-end': edges.overflowing && !edges.atEnd ? '' : undefined,
  };
}

/**
 * The one tab row of a Setup area (DECISIONS 2026-10-22), in the app's shared tab look (pages 43–63 C-2,
 * `TAB_ROW_CLASSES` / `tabLinkClass`): one row of links under the page header that scrolls sideways on a phone with the
 * current tab brought into view, on the list pages and on their record / form sub-pages alike. On a phone the tabs snap
 * to their start and the side with more tabs fades (UI review 47.8). Nothing when the area has a single page.
 */
export function AreaTabs({ tabs, current, end, showSingle = false }: AreaTabsProps) {
  const ref = useSelectedInView<HTMLElement>(current ?? '');
  const edges = useOverflowEdges(ref);
  if (tabs.length < (showSingle ? 1 : 2)) return null;
  const nav = (
    <nav
      ref={ref}
      aria-label="Pages of this setup area"
      className={cn(TAB_ROW_CLASSES.nav, TAB_ROW_EDGE_CLASSES.nav, end && 'min-w-0 flex-1 border-b-0')}
      {...edgeAttributes(edges)}
    >
      <ul className={TAB_ROW_CLASSES.list}>
        {tabs.map((tab) => {
          const active = tab.key === current;
          return (
            <li key={tab.key} className={cn(TAB_ROW_CLASSES.item, TAB_ROW_EDGE_CLASSES.item)}>
              <Link to={tab.to} aria-current={active ? 'page' : undefined} className={tabLinkClass(active)} data-testid={tab.testId}>
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
  if (!end) return nav;
  return (
    <div className="flex items-center gap-3 border-b" data-testid="area-tabs-row">
      {nav}
      <div className="ms-auto shrink-0 pb-2 text-sm">{end}</div>
    </div>
  );
}
