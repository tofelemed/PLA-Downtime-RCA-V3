import { HEAD_BAND, REPORT_HEAD } from '@/features/ux-kit/data-table';
import { cn } from '@/lib/utils';

/**
 * The cause tree table's columns from 640 px (owner 14 Dec 2026, as the plant hierarchy): the name (indented, never cut),
 * the code, the category, the description and, for writers, the row's buttons. Head and rows share it, so the columns
 * line up at every depth.
 */
export function causeGridClass(withActions: boolean): string {
  return cn(
    'grid items-center gap-x-3 px-1 text-[13px]',
    withActions ? 'grid-cols-[minmax(0,1.2fr)_minmax(0,12rem)_8rem_minmax(0,1fr)_6.5rem]' : 'grid-cols-[minmax(0,1.2fr)_minmax(0,12rem)_8rem_minmax(0,1fr)]',
  );
}

/** The grey column head over the tree (visual only: each row reads its own values, the nested list stays for screen readers). */
export function CauseTreeHead({ withActions }: { withActions: boolean }) {
  return (
    <div aria-hidden className={cn(causeGridClass(withActions), 'mb-1 h-8 rounded font-medium text-muted-foreground', REPORT_HEAD, HEAD_BAND)} data-testid="cause-tree-head">
      <span className="ps-8">Name</span>
      <span>Code</span>
      <span>Category</span>
      <span>Description</span>
      {withActions && <span />}
    </div>
  );
}
