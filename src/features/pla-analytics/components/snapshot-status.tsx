import type { AnalyticsResponse } from '@/api/v2/types/envelopes';
import { WarningNote } from '@/features/ux-kit/report-look';
import { useCalendarPreference } from '@/lib/dates';
import { incompleteNoteText, isIncomplete } from '../model/snapshot-basis';

export interface SnapshotStatusProps {
  /** the page's lead report (the one every widget shares the runs of, T24) */
  response: AnalyticsResponse<{ calculationRunIds: string[] }> | undefined;
  /** the scope shows approved revisions only: coverage is the share of periods approved, never "calculated" */
  approvedOnly?: boolean;
}

/**
 * The one warning note above a card's figures when they are incomplete (owner page rules, D11-3b): the share of
 * periods counted and how many are missing. Runs, policy versions, coverage and the as-of time are in the card's
 * help dialog (`snapshotBasisText`, owner D10); scope, timezone and approval are not repeated.
 */
export function SnapshotStatus({ response, approvedOnly = false }: SnapshotStatusProps) {
  const { digits } = useCalendarPreference();
  if (!isIncomplete(response)) return null;
  return (
    <WarningNote lead="Totals are incomplete:" testId="snapshot-incomplete">
      {incompleteNoteText(response, approvedOnly, digits)}
    </WarningNote>
  );
}
