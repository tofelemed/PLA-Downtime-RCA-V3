import type { WeekStart } from '@/api/v2/types/administration';

/**
 * The seven possible first days of a plant's reporting week (DT-10; any day since 21 Oct 2026). A plain hint names only
 * the last day, as the label already names the first (UI review 62.5); the two named weeks keep their full hints.
 */
export const WEEK_START_CHOICES = [
  { value: 'saturday', label: 'Saturday', hint: 'Iranian week: Saturday to Friday, weekend Thursday and Friday' },
  { value: 'sunday', label: 'Sunday', hint: 'to Saturday' },
  { value: 'monday', label: 'Monday', hint: 'ISO 8601 week: Monday to Sunday' },
  { value: 'tuesday', label: 'Tuesday', hint: 'to Monday' },
  { value: 'wednesday', label: 'Wednesday', hint: 'to Tuesday' },
  { value: 'thursday', label: 'Thursday', hint: 'to Wednesday' },
  { value: 'friday', label: 'Friday', hint: 'to Thursday' },
] as const satisfies ReadonlyArray<{ value: WeekStart; label: string; hint: string }>;

/** Whether a select's value is one of the seven week starts. */
export function isWeekStart(value: string): value is WeekStart {
  return WEEK_START_CHOICES.some((choice) => choice.value === value);
}

/** Display name of a stored week start ("Not set" when the plant record has none yet). */
export function weekStartLabel(weekStart: string | null | undefined): string {
  return WEEK_START_CHOICES.find((choice) => choice.value === weekStart)?.label ?? 'Not set';
}

/** Why a settings card's Save is disabled while nothing changed (page 62 ruling 6). */
export const NO_CHANGE_REASON = 'No change to save.';

/** Why a plant setting shows as text without Save: who may change the plant settings. */
export const READ_ONLY_REASON = 'Only a plant administrator or a manager approver of this plant can change these settings.';
