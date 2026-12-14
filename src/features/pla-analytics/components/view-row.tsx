import { Link, useLocation } from 'react-router-dom';
import { segmentSizeClasses, useControlPlace, type ControlPlace } from '@/features/ux-kit/controls/control-place';
import { useLatestLinkClick } from '@/features/ux-kit/use-latest-link-click';
import { useSelectedInView } from '@/features/ux-kit/use-selected-in-view';
import { cn } from '@/lib/utils';
import { viewHref, type ViewMode } from '../model/view-modes';

export interface ViewRowProps {
  /** the URL parameter that holds the view; the first option leaves it out */
  param: string;
  options: readonly ViewMode[];
  /** the row's accessible name, e.g. "Loss breakdown views" */
  label: string;
  /** parameters every view link drops (an open drill of the current view, page 6 ruling 2); none by default */
  reset?: readonly string[];
  /** opt-in: the selected view when the page resolves it itself (an alias such as `?tab=review`, page 30) */
  current?: string;
  /** opt-in: the links keep the navigation state the page was opened with (an object page's way back, page 30) */
  keepState?: boolean;
}

/**
 * A page's distinct questions as a row of views under the tab row (owner page rules: tabs only for distinct
 * questions, in the URL): a segmented control on a `surface.raised` track, a level below the tab row (UI review X15),
 * of links that keep the scope, the current one in `surface.selected` with `aria-current`.
 * One view is no choice, so no row (a declared plant's Trends).
 */
/** The track and segment size: the place's height in a page header or card head (owner 14 Dec 2026), else the row look. */
function sizeOf(place: ControlPlace | null) {
  if (!place) return { track: 'p-1', item: 'px-3 py-1.5 text-sm' };
  return segmentSizeClasses(place);
}

export function ViewRow({ param, options, label, reset, current: given, keepState = false }: ViewRowProps) {
  const location = useLocation();
  const asked = new URLSearchParams(location.search).get(param);
  const current = given ?? options.find((option) => option.value === asked)?.value ?? options[0]?.value ?? '';
  const ref = useSelectedInView<HTMLElement>(current);
  const latestClick = useLatestLinkClick();
  const size = sizeOf(useControlPlace());
  if (options.length < 2) return null;
  return (
    // one line that scrolls sideways on a phone, wrapping from 640 px (UI review X2)
    <nav ref={ref} aria-label={label} className={cn('relative inline-flex max-w-full flex-nowrap gap-0.5 overflow-x-auto rounded-lg border bg-surface-raised sm:flex-wrap', size.track)} data-testid="view-row">
      {options.map((option) => {
        const selected = option.value === current;
        return (
          <Link
            key={option.value}
            to={viewHref(location, { param, options, reset }, option.value)}
            state={keepState ? location.state : undefined}
            onClick={latestClick((address) => viewHref(address, { param, options, reset }, option.value), keepState ? location.state : undefined)}
            aria-current={selected ? 'page' : undefined}
            className={cn('shrink-0 whitespace-nowrap rounded-md text-muted-foreground hover:bg-surface-hover hover:text-foreground', size.item, selected && 'bg-surface-selected font-semibold text-action-primary hover:bg-surface-selected')}
          >
            {option.label}
          </Link>
        );
      })}
    </nav>
  );
}
