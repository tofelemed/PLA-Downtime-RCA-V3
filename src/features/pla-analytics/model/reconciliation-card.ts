import { sharedValueOf } from '@/features/ux-kit/data-table/constant-column';
import { displayCount } from '@/features/ux-kit/format/plural';
import type { AnalyticsScope } from './analytics-scope';

/**
 * "Overdue (38)"; with the list cut at the server's limit "Overdue (120, the 50 oldest)" (page 6 ruling 5): count and
 * truncation in the title, as page 3's "Loss lines with no event (120, the 50 largest)". Counts in the plant's digits.
 */
export function overdueTitle(count: number, listed: number, number: (value: number) => string = displayCount): string {
  const cut = count > listed ? `, the ${number(listed)} oldest` : '';
  return `Overdue (${number(count)}${cut})`;
}

/** No listed row has a plan: the no-plan wording is said once above the table instead of on every row (ruling 10). */
export function noPlanForAll(rows: ReadonlyArray<{ planId?: string | null }>): boolean {
  return rows.length > 0 && rows.every((row) => !row.planId);
}

/** The scope holds one unit (one chosen, or the plant has one): the band names it, so no Unit column (ruling 11). */
export function oneUnitScope(scope: Pick<AnalyticsScope, 'unitIds'>, units: readonly unknown[]): boolean {
  return scope.unitIds.length === 1 || units.length === 1;
}

/**
 * The unit every listed row shares while the band does not already fix one (UI review X6): the Unit column drops out
 * and the card names the unit once. Null when the band names it (one unit chosen, or the plant has one), when the
 * rows differ, or when there are no rows.
 */
export function rowsUnit<T>(scope: Pick<AnalyticsScope, 'unitIds'>, units: readonly unknown[], rows: readonly T[], unitOf: (row: T) => string): string | null {
  if (oneUnitScope(scope, units)) return null;
  return sharedValueOf(rows, unitOf) ?? null;
}

/** The window's start and end fall in different years: period dates carry the year (ruling 12, as the loss events). */
export function windowCrossesYear(scope: Pick<AnalyticsScope, 'from' | 'to'>): boolean {
  return new Date(scope.from).getUTCFullYear() !== new Date(scope.to).getUTCFullYear();
}
