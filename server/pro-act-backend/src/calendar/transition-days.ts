/** What the day-start transition rule reads of a shift instance. */
export interface TimedInstance {
  localDate: string;
  utcStart: Date;
  utcEnd: Date;
  localStart: string;
  localEnd: string;
  utcOffsetStart: number;
  utcOffsetEnd: number;
}

/** Per operational date, the instance that starts first among every later date (a suffix minimum). */
function laterFirstStarts<T extends TimedInstance>(
  rows: readonly T[],
): Map<string, T> {
  const first = new Map<string, T>();
  for (const row of rows) {
    const current = first.get(row.localDate);
    if (!current || row.utcStart < current.utcStart)
      first.set(row.localDate, row);
  }
  const dates = [...first.keys()].sort().reverse();
  const later = new Map<string, T>();
  let earliest: T | undefined;
  for (const date of dates) {
    if (earliest) later.set(date, earliest);
    const own = first.get(date) as T;
    if (!earliest || own.utcStart < earliest.utcStart) earliest = own;
  }
  return later;
}

/**
 * The day-start transition rule (P4 review #3, the clip rule of A19): when a later operational date starts before an
 * instance of an earlier date ends (the day start moved earlier), the earlier date is the transition day and is
 * shortened. Its instance ends at the later date's first start; one that starts at or after it is dropped (null).
 * Every other row is returned as is, in input order.
 */
export function shortenTransitionDays<T extends TimedInstance>(
  rows: readonly T[],
): Array<T | null> {
  const later = laterFirstStarts(rows);
  return rows.map((row) => {
    const bound = later.get(row.localDate);
    if (!bound || row.utcEnd.getTime() <= bound.utcStart.getTime()) return row;
    if (row.utcStart.getTime() >= bound.utcStart.getTime()) return null;
    return {
      ...row,
      utcEnd: bound.utcStart,
      localEnd: bound.localStart,
      utcOffsetEnd: bound.utcOffsetStart,
    };
  });
}
