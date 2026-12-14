import { useSaveWeekendDays, useSaveWeekStart } from './use-tenant-display-settings';

/** What changed in the reporting week dialog: only the changed settings are sent. */
export interface ReportingWeekChanges {
  weekStart?: string;
  weekendDays?: number[];
}

/**
 * Saves the reporting week dialog with the two calls the card's two forms made before (owner 14 Dec 2026: one Edit per
 * card): `PATCH display-settings { weekStart }` and then `{ weekendDays }`, each only when it changed. `onDone` runs
 * after both; a refusal stops there and stays readable in `error` (the dialog shows it and stays open).
 */
export function useReportingWeekSave(onDone: () => void) {
  const week = useSaveWeekStart();
  const weekend = useSaveWeekendDays();
  const submit = async (changes: ReportingWeekChanges) => {
    try {
      if (changes.weekStart !== undefined) await week.mutateAsync(changes.weekStart);
      if (changes.weekendDays !== undefined) await weekend.mutateAsync(changes.weekendDays);
      onDone();
    } catch {
      // the refused call's error is the mutation's own state, shown in the dialog
    }
  };
  return { submit, pending: week.isPending || weekend.isPending, error: week.error ?? weekend.error };
}
