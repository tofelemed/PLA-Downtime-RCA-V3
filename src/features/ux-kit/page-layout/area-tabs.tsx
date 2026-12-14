import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { useControlPlace, type ControlPlace } from '../controls/control-place';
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
   * the row and the link then share one bottom rule. Below 640 px the link drops to its own line under the tabs,
   * right-aligned, so the tabs keep the whole row (UI review 55.3)
   */
  end?: ReactNode;
  /**
   * opt-in (page 51 S2): show the row even with one tab — on a refusal page the one page of the area the reader may
   * open is the way on
   */
  showSingle?: boolean;
  /** opt-in: the row's accessible name when a page has two rows (a Configuration entry's tabs above its own lists) */
  label?: string;
  /** opt-in (owner 14 Dec 2026, as My work): the tabs sit top right in the page header, no rule under them */
  inHeader?: boolean;
}

/** A tab row in the page header takes the header's control size (owner 14 Dec 2026); elsewhere the place it sits in, if any. */
function useTabPlace(inHeader: boolean): ControlPlace | null {
  const place = useControlPlace();
  return inHeader ? 'header' : place;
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
export function AreaTabs({ tabs, current, end, showSingle = false, label = 'Pages of this setup area', inHeader = false }: AreaTabsProps) {
  const ref = useSelectedInView<HTMLElement>(current ?? '');
  const edges = useOverflowEdges(ref);
  const place = useTabPlace(inHeader);
  if (tabs.length < (showSingle ? 1 : 2)) return null;
  const nav = (
    <nav
      ref={ref}
      aria-label={label}
      className={inHeader ? 'relative max-w-full overflow-x-auto' : cn(TAB_ROW_CLASSES.nav, TAB_ROW_EDGE_CLASSES.nav, end && 'w-full sm:w-auto sm:min-w-0 sm:flex-1 sm:border-b-0')}
      {...edgeAttributes(edges)}
    >
      <ul className={TAB_ROW_CLASSES.list}>
        {tabs.map((tab) => {
          const active = tab.key === current;
          return (
            <li key={tab.key} className={cn(TAB_ROW_CLASSES.item, TAB_ROW_EDGE_CLASSES.item)}>
              <Link to={tab.to} aria-current={active ? 'page' : undefined} className={tabLinkClass(active, place)} data-testid={tab.testId}>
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
    <div className="flex flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-3 sm:border-b" data-testid="area-tabs-row">
      {nav}
      <div className="shrink-0 text-sm sm:ms-auto sm:pb-2">{end}</div>
    </div>
  );
}
