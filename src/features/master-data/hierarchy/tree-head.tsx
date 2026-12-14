import { HEAD_BAND, REPORT_HEAD } from '@/features/ux-kit/data-table';
import { cn } from '@/lib/utils';
import { TREE_GRID_CLASS } from './record-label';

/**
 * The tree table's column head (owner 14 Dec 2026): the shared grey table header band over the name and code columns.
 * Visual only: every row reads its kind and code itself, so screen readers keep the nested list.
 */
export function TreeHead() {
  return (
    <div aria-hidden className={cn(TREE_GRID_CLASS, 'mb-1 h-8 rounded font-medium text-muted-foreground', REPORT_HEAD, HEAD_BAND)} data-testid="hierarchy-head">
      <span className="ps-2">Name</span>
      <span className="hidden sm:block">Code</span>
      <span />
    </div>
  );
}
