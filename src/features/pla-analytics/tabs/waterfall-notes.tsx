import type { AnalyticsResponse } from '@/api/v2/types/envelopes';
import type { ScopeWaterfallView } from '@/api/v2/types/pla-analytics';
import { policyVersionsLabel } from '@/features/ux-kit/labels';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { formatShortDateTime, localizeNumber, useCalendarPreference } from '@/lib/dates';
import { StatusIcon } from '@/lib/icons';
import { incompleteText } from '../model/waterfall-incomplete';

type WaterfallResponse = AnalyticsResponse<ScopeWaterfallView>;

/** The one incomplete-data note of the overview card (owner D6, 11 Nov 2026): warning tone, glyph and words. */
export function IncompleteNote({ response, approvedOnly }: { response: WaterfallResponse; approvedOnly: boolean }) {
  const { digits } = useCalendarPreference();
  const text = incompleteText(response, approvedOnly, digits);
  if (!text) return null;
  return (
    <p data-testid="waterfall-incomplete" role="status" className="flex items-start gap-2 rounded-md border-l-[3px] border-status-warning-fg bg-status-warning-bg px-3 py-2 text-sm text-status-warning-fg">
      <StatusIcon.warning aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
      <span>
        <strong>Totals are incomplete:</strong> {text}.
      </span>
    </p>
  );
}

/** Where the figures come from, behind the card title's "?": runs, policy versions and when the server produced them. */
export function WaterfallDetails({ response, timeZone }: { response: WaterfallResponse; timeZone: string }) {
  const pref = useCalendarPreference();
  const runs = response.data.calculationRunIds?.length ?? 0;
  const asOf = response.asOf ? ` · as of ${formatShortDateTime(response.asOf, { timeZone, ...pref })}` : '';
  return <span data-testid="waterfall-details">{localizeNumber(runs === 1 ? '1 calculation run' : `${runs} calculation runs`, pref.digits)} · {policyVersionsLabel(response.policyVersion)}{asOf}</span>;
}

/** The server's exact check that the bars close to actual, as a status badge with tone, glyph and words. */
export function ClosesBadge({ closes }: { closes: boolean }) {
  return (
    <StatusBadge tone={closes ? 'success' : 'danger'} icon={closes ? StatusIcon.success : StatusIcon.error} data-testid="waterfall-closes" data-closes={String(closes)}>
      {closes ? 'Closes to actual' : 'Does not close'}
    </StatusBadge>
  );
}
