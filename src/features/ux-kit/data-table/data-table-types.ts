import type { ReactNode } from 'react';
import type { PagerModel } from './pager-model';

/** One column of a `DataTable`. `cell` returns display text (never a raw id) or an element. */
export interface DataTableColumn<T> {
  id: string;
  header: ReactNode;
  cell: (row: T, index: number) => ReactNode;
  align?: 'left' | 'right' | 'center';
  /** CSS width, e.g. "8rem" or "20%" (virtualized tables use it as the grid track) */
  width?: string;
  nowrap?: boolean;
  /** the heading may wrap to a second line (long headings of a wide table, UI review X5 d); headings stay on one line by default */
  wrapHeader?: boolean;
  /** accessible column name when `header` is not text (an icon, a checkbox, a `SplitHeading`) */
  headerLabel?: string;
}

/** Query facts of the rows; `usePagedQuery` returns this object as `status`. */
export interface DataTableStatus {
  isLoading?: boolean;
  isError?: boolean;
  error?: unknown;
  onRetry?: () => void;
  /** new data is on its way while the previous rows stay visible (thin bar on top) */
  isRefreshing?: boolean;
}

export interface DataTableEmpty {
  title?: string;
  text?: string;
  /** e.g. a "Clear filters" or "Add unit" button */
  action?: ReactNode;
}

export type DataTableDensity = 'comfortable' | 'compact';

export interface DataTableProps<T> {
  /** accessible name of the table (rendered as a visually hidden caption) */
  caption: string;
  columns: ReadonlyArray<DataTableColumn<T>>;
  rows: readonly T[];
  getRowKey: (row: T) => string;
  /** DOM id of a row, so a deep link (`#rate-<id>`) can scroll to and highlight it */
  getRowAnchor?: (row: T) => string | undefined;
  /**
   * `'client'` (default): the table pages `rows` itself, 20 per page. A `PagerModel` (from
   * `usePagedQuery` / `useClientPager`): `rows` is already the current page. `'none'`: all rows, only
   * for short fixed lists or with `virtualize`.
   */
  pager?: PagerModel | 'client' | 'none';
  status?: DataTableStatus;
  empty?: DataTableEmpty;
  /** makes rows keyboard-activatable (Enter / Space) and clickable */
  onRowClick?: (row: T) => void;
  /** with `onRowClick`: only the rows it accepts are activatable (a short list where some rows lead nowhere); all by default */
  canActivateRow?: (row: T) => boolean;
  /** action text of an activatable row, e.g. "Open case …", read before the cell text (never replaces it) */
  rowLabel?: (row: T) => string;
  /**
   * rows have a link cell to the same target as `onRowClick`: the link is the keyboard path, so rows stay
   * clickable with the mouse but are not an extra tab stop (H-10)
   */
  rowsHaveLink?: boolean;
  /** default true: the header stays visible while the body scrolls inside `maxHeight` */
  stickyHeader?: boolean;
  maxHeight?: number | string;
  /**
   * a table known to be wide: its scroll box is a labelled, keyboard-focusable region even while it fits. Any table
   * whose content overflows becomes that region on its own and shows an end fade (UI review X5 b, c)
   */
  scrollable?: boolean;
  /** the first column (the row's name) stays at the start edge while the figures scroll sideways (UI review X5 a) */
  stickyFirstColumn?: boolean;
  /**
   * a value a run of rows shares (rows ordered by it), shown once as a heading row over its rows instead of a repeated
   * column (UI review 8.2, X6); none by default
   */
  groupOf?: (row: T) => string;
  /** long in-memory lists with `pager: 'none'` only: render only the visible window of rows */
  virtualize?: { rowHeight: number; height: number };
  density?: DataTableDensity;
  className?: string;
  /** one `<tr>` in a `<tfoot>`, aligned with the columns and shown on every page (e.g. a server total) */
  footer?: ReactNode;
}
