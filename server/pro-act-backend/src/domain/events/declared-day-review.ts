import {
  declaredMatch,
  DeclaredEventKey,
  DeclaredPeriodKey,
  sameWindow,
} from '../accounting/declared-match';

/** The review findings of a declared event against its production date (P4 4.7, I10, R2). */
export type DeclaredDayFinding =
  | 'declared_grain_mismatch'
  | 'declared_unknown_shift'
  | 'declared_date_window_mismatch';

export const DECLARED_DAY_FINDINGS: readonly DeclaredDayFinding[] = [
  'declared_grain_mismatch',
  'declared_unknown_shift',
  'declared_date_window_mismatch',
];

export interface DeclaredDayInput {
  event: DeclaredEventKey;
  /** the current periods of the event's unit and production date, by start */
  periods: readonly DeclaredPeriodKey[];
  /** the shift names of the unit's calendar instances that date */
  shiftNames: readonly string[];
}

/**
 * What a person must look at for a declared event (I10, A26). Pure.
 * - `declared_unknown_shift`: the event names a shift the calendar does not have that date.
 * - `declared_grain_mismatch`: no period of the date takes the event, but it fits the other grain (a daily total on
 *   shift periods, a shift on a day period): "Account this day per day / per shift" fixes it.
 * - `declared_date_window_mismatch`: the matched period has another window (an OT day cut at midnight), or no period
 *   takes an event without a shift whose window fits neither grain (a 4 h manual loss under shift cadence).
 * An event without a production date, or a date without periods yet, gives no grain or window finding (the
 * materializer reviews the date again when its periods appear, A25).
 */
export function declaredDayFindings(
  input: DeclaredDayInput,
): DeclaredDayFinding[] {
  const { event, periods, shiftNames } = input;
  const findings: DeclaredDayFinding[] = [];
  if (event.shiftName !== null && !shiftNames.includes(event.shiftName)) {
    findings.push('declared_unknown_shift');
  }
  if (!event.productionDate || periods.length === 0) return findings;
  const windows = periods.map((p) => p.window);
  const results = periods.map((p) => declaredMatch(event, p, windows));
  const matched = periods[results.indexOf('match')];
  if (matched) {
    if (!sameWindow(event, matched.window)) {
      findings.push('declared_date_window_mismatch');
    }
    return findings;
  }
  if (results.includes('grain_mismatch')) {
    findings.push('declared_grain_mismatch');
  } else if (event.shiftName === null) {
    findings.push('declared_date_window_mismatch');
  }
  return findings;
}
