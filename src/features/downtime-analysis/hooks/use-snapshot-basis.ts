import type { AnalyticsResponse } from '@/api/v2/types/envelopes';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { snapshotBasisText } from '@/features/pla-analytics/model/snapshot-basis';
import { formatShortDateTime, useCalendarPreference } from '@/lib/dates';

type Snapshot = AnalyticsResponse<{ calculationRunIds: string[] }>;

/** When the figures were produced, in the plant's short form ("12 Nov 02:28"); null without a response. */
export function useAsOfText(response: Snapshot | undefined): string | null {
  const env = useEventHubEnv();
  const pref = useCalendarPreference();
  return response?.asOf ? formatShortDateTime(response.asOf, { timeZone: env.timezone, ...pref }) : null;
}

/**
 * The page snapshot's data basis for a help dialog (page 13 ruling 9): "42 calculation runs · OEE policy v2 · 98 % of
 * periods calculated · as of 12 Nov 02:28". The downtime figures stand on the OEE policy (its micro-stop threshold,
 * availability), so the policy keeps that name here. Null while there is no response.
 */
export function useSnapshotBasis(response: Snapshot | undefined, approvedOnly: boolean): string | null {
  const { digits } = useCalendarPreference();
  const asOf = useAsOfText(response);
  return response ? snapshotBasisText(response, { approvedOnly, asOf, digits, oee: true }) : null;
}
