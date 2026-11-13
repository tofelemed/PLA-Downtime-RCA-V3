/** The restatement table's three value columns; each value cell carries its column's name for the phone layout. */
export type DeltaColumns = readonly [string, string, string];

export const deltaColumns = (superseded: number, revision: number): DeltaColumns => [`Approved revision ${superseded}`, `Revision ${revision}`, 'Change'];

/**
 * Below 640 px a row stacks (UI review X16): the figure's name on its own line, then the three values side by side, each
 * with its column's name above it (`data-label`) and the values on one line at the cell bottom even where a name wraps;
 * the column heads stay for screen readers. From 640 px it is a table row.
 */
export const DELTA_TABLE = 'block w-full text-sm sm:table';
export const DELTA_HEAD = 'sr-only sm:not-sr-only sm:table-header-group';
export const DELTA_BODY = 'block sm:table-row-group';
export const DELTA_ROW = 'grid grid-cols-3 gap-x-2 border-b py-1 sm:table-row sm:border-0 sm:py-0';
export const DELTA_NAME = 'col-span-3 px-2 text-left font-normal sm:table-cell';
export const DELTA_CELL =
  'flex flex-col justify-end px-2 text-left tabular-nums before:block before:text-xs before:font-normal before:text-muted-foreground before:content-[attr(data-label)] sm:table-cell sm:text-right sm:before:content-none';
