import type { ReactNode } from 'react';
import type { AnalyticsResponse } from '@/api/v2/types/envelopes';
import { WarningNote } from '@/features/ux-kit/report-look';
import { useCalendarPreference } from '@/lib/dates';
import { snapshotNoteText } from '../model/snapshot-basis';

export interface SnapshotStatusProps {
  /** the page's lead report (the one every widget shares the runs of, T24) */
  response: AnalyticsResponse<{ calculationRunIds: string[] }> | undefined;
  /** the scope shows approved revisions only: coverage is the share of periods approved, never "calculated" */
  approvedOnly?: boolean;
  /** the card's own clause after the coverage (e.g. the slices its figures leave out); shown alone when coverage is complete */
  extra?: string | null;
  /** opt-in (Reports' OEE by day, page 40 ruling 9): a way out after the text, said once for the card (e.g. Plans ↗) */
  link?: ReactNode;
}

/**
 * The one warning note above a card's figures when they are incomplete (owner page rules, D11-3b): the share of
 * periods counted and how many are missing, then the card's own clause. Runs, policy versions, coverage and the
 * as-of time are in the card's help dialog (`snapshotBasisText`, owner D10); scope, timezone and approval are not repeated.
 */
export function SnapshotStatus({ response, approvedOnly = false, extra, link }: SnapshotStatusProps) {
  const { digits } = useCalendarPreference();
  const text = snapshotNoteText(response, { approvedOnly, digits, extra });
  if (!text) return null;
  return (
    <WarningNote lead="Totals are incomplete:" testId="snapshot-incomplete">
      {text}
      {link && <> {link}</>}
    </WarningNote>
  );
}
