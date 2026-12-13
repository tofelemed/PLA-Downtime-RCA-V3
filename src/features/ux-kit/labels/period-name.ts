/** What a period name needs: its operational date, its calendar shift and whether it spans the whole day. */
export interface PeriodNameParts {
  /** the period's operational date (`YYYY-MM-DD`) */
  localDate: string;
  /** the calendar shift's name ("Day", "Night", "A"); null for a period without a shift */
  shiftName: string | null | undefined;
  /** the period spans its whole operational day (day grain); a missing flag reads as a shift */
  isDayGrain?: boolean;
}

/** "Day shift" for a word name, "Shift A" for a letter or number; a name that already says "shift" stays. */
export function shiftWord(shiftName: string): string {
  const name = shiftName.trim();
  if (/shift/i.test(name)) return name;
  return /^[A-Za-z0-9]{1,2}$/.test(name) ? `Shift ${name}` : `${name} shift`;
}

/**
 * One period name everywhere (owner P02 D14): "11 Nov" for a whole-day period, "8 Nov · Day shift" or
 * "8 Nov · Shift A" for a shift, so a shift named "Day" never reads like a whole day.
 */
export function periodName(parts: PeriodNameParts, shortDay: (localDate: string) => string): string {
  const day = shortDay(parts.localDate);
  const shift = parts.shiftName?.trim();
  if (parts.isDayGrain || !shift) return day;
  return `${day} · ${shiftWord(shift)}`;
}
