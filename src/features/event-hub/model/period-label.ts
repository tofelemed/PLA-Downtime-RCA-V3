/** Shift name of a period that spans its whole operational day (day grain, declared mode). */
const DAY_PERIOD = 'Day';

/**
 * A production period in words, the same on every event view (QA L14; page 30 ruling 20): the short plant day, then the
 * shift — "17 Oct · Shift A", "30 Oct · Day" for a day-grain period; `shortDay` adds the year outside the plant year.
 */
export function periodLabel(localDate: string, shiftName: string | null | undefined, shortDay: (day: string) => string): string {
  const day = shortDay(localDate);
  if (shiftName === DAY_PERIOD) return `${day} · Day`;
  return shiftName ? `${day} · Shift ${shiftName}` : day;
}
