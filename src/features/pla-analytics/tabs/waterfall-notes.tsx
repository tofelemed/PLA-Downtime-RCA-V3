import type { AnalyticsResponse } from '@/api/v2/types/envelopes';
import type { ScopeWaterfallView } from '@/api/v2/types/pla-analytics';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { formatShortDateTime, localizeNumber, useCalendarPreference } from '@/lib/dates';
import { StatusIcon } from '@/lib/icons';
import { WarningNote } from '@/features/ux-kit/report-look';
import { incompleteText } from '../model/waterfall-incomplete';
import { basisPolicyText } from '../model/snapshot-basis';

type WaterfallResponse = AnalyticsResponse<ScopeWaterfallView>;

/** The one incomplete-data note of the overview card (owner D6, 11 Nov 2026): warning tone, glyph and words. */
export function IncompleteNote({ response, approvedOnly }: { response: WaterfallResponse; approvedOnly: boolean }) {
  const { digits } = useCalendarPreference();
  const text = incompleteText(response, approvedOnly, digits);
  if (!text) return null;
  return (
    <WarningNote lead="Totals are incomplete:" testId="waterfall-incomplete">
      {text}.
    </WarningNote>
  );
}

/** Where the figures come from, in the card's help: runs, policy versions (no "OEE" on this card, UI review 1.4) and when they were produced. */
export function WaterfallDetails({ response, timeZone }: { response: WaterfallResponse; timeZone: string }) {
  const pref = useCalendarPreference();
  const runs = response.data.calculationRunIds?.length ?? 0;
  const asOf = response.asOf ? ` · as of ${formatShortDateTime(response.asOf, { timeZone, ...pref })}` : '';
  return <span data-testid="waterfall-details">{localizeNumber(runs === 1 ? '1 calculation run' : `${runs} calculation runs`, pref.digits)} · {basisPolicyText(response.policyVersion)}{asOf}</span>;
}

/** The server's exact check that the bars close to actual, as a status badge with tone, glyph and words. */
export function ClosesBadge({ closes }: { closes: boolean }) {
  return (
    <StatusBadge tone={closes ? 'success' : 'danger'} icon={closes ? StatusIcon.success : StatusIcon.error} data-testid="waterfall-closes" data-closes={String(closes)}>
      {closes ? 'Closes to actual' : 'Does not close'}
    </StatusBadge>
  );
}
