import type { AnalyticsResponse } from '@/api/v2/types/envelopes';
import type { ScopeWaterfallView } from '@/api/v2/types/pla-analytics';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { useCalendarPreference } from '@/lib/dates';
import { StatusIcon } from '@/lib/icons';
import { CLOSE_RULE } from '../model/waterfall-help';
import { incompleteText } from '../model/waterfall-incomplete';

type WaterfallResponse = AnalyticsResponse<ScopeWaterfallView>;

/** The overview card's incomplete-data "!" (owner D6, 11 Nov 2026; owner P01 D4): one hover line after the title. */
export function IncompleteGlyph({ response, approvedOnly }: { response: WaterfallResponse; approvedOnly: boolean }) {
  const { digits } = useCalendarPreference();
  const text = incompleteText(response, approvedOnly, digits);
  return text ? <WarnGlyph text={`Totals are incomplete: ${text}.`} testId="waterfall-incomplete" /> : null;
}

/** The server's exact check that the bars close to actual, as a status badge with tone, glyph and words; a failed check says why on hover. */
export function ClosesBadge({ closes }: { closes: boolean }) {
  return (
    <StatusBadge tone={closes ? 'success' : 'danger'} icon={closes ? StatusIcon.success : StatusIcon.error} title={closes ? undefined : CLOSE_RULE} data-testid="waterfall-closes" data-closes={String(closes)}>
      {closes ? 'Closes to actual' : 'Does not close'}
    </StatusBadge>
  );
}
