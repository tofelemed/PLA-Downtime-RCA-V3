import { sharedValueOf } from '@/features/ux-kit/data-table/constant-column';
import { formatShortDateTime, type DateDisplayOptions } from '@/lib/dates';

/** Whether a table of the period shows its Product column, and the product it names once in its title instead. */
export interface ProductColumn {
  column: boolean;
  title: string | null;
}

/**
 * The Product column of the adjustments and dispositions tables (page 10 ruling 20, UI review X6): shown only when the
 * rows name more than one product. A product every row shares is named once in the title, but only when the period
 * has more than one product: with one, the Actuals card above names it.
 */
export function productColumnOf(rowProducts: ReadonlyArray<string | null>, periodProducts: ReadonlyArray<string | null>, nameOf: (id: string | null) => string): ProductColumn {
  if (rowProducts.length === 0) return { column: false, title: null };
  const shared = sharedValueOf(rowProducts, (id) => id);
  if (shared === undefined) return { column: true, title: null };
  return { column: false, title: new Set(periodProducts).size > 1 ? nameOf(shared) : null };
}

const dateOf = (text: string) => text.slice(0, text.lastIndexOf(' '));
const timeOf = (text: string) => text.slice(text.lastIndexOf(' ') + 1);

/** "29 Oct 08:00 → 12:00": the end as a time when it falls on the start's plant day, else in full (page 10 ruling 24). */
export function producedText(start: string, end: string, opts: DateDisplayOptions): string {
  const from = formatShortDateTime(start, opts);
  const to = formatShortDateTime(end, opts);
  return `${from} → ${dateOf(from) === dateOf(to) ? timeOf(to) : to}`;
}
