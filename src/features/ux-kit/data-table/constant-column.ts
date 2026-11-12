/**
 * The value every row shares, or undefined when the rows differ or there are none (UI review X6, owner page rules:
 * a column that is the same on every row drops out and is named once, in the heading or a note). The rule looks at
 * the rows shown, never at how many units or kinds the plant has.
 */
export function sharedValueOf<T, V>(rows: readonly T[], valueOf: (row: T) => V): V | undefined {
  if (rows.length === 0) return undefined;
  const first = valueOf(rows[0]);
  return rows.every((row) => valueOf(row) === first) ? first : undefined;
}
