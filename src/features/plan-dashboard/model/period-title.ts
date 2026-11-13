import { formatShortDate, type CalendarDisplayOptions } from '@/lib/dates';

export interface PeriodTitleParts {
  unitName: string;
  /** the period's operational date (`YYYY-MM-DD`) */
  localDate: string;
  /** the calendar shift's name, e.g. "A"; null for a period without a shift */
  shiftName: string | null;
}

/** "Shift A" for a bare shift name; a name that already says "shift" stays as it is; the day-grain period "Day" is not a shift. */
export function shiftLabel(shiftName: string): string {
  if (/^day$/i.test(shiftName)) return shiftName;
  return /shift/i.test(shiftName) ? shiftName : `Shift ${shiftName}`;
}

/**
 * The period page's tab title (QA planning; page 10 ruling 1, the h1 is "Production period"): unit, the short
 * operational date with its year in the plant calendar and shift, so several open periods can be told apart,
 * e.g. "HDPE Extruder 1 — 17 Oct 2026 · Shift A".
 */
export function periodTitle(parts: PeriodTitleParts, display: CalendarDisplayOptions = {}): string {
  const date = formatShortDate(parts.localDate, display, true);
  const shift = parts.shiftName?.trim() ? ` · ${shiftLabel(parts.shiftName.trim())}` : '';
  return `${parts.unitName} — ${date}${shift}`;
}

/** The plan's period grid page name: its h1 and every link back to it use this one label (re-test N5). */
export function periodGridTitle(planName: string | null | undefined): string {
  return planName ? `${planName} · period accounting` : 'Period accounting';
}
