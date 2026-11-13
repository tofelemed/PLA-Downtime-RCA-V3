import type { AnalyticsResponse } from '@/api/v2/types/envelopes';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { Section } from '@/features/ux-kit/page-layout';
import { useCausesBasis } from '../hooks/use-causes-basis';
import { useDowntimeBundle, type DowntimeBundleResult } from '../hooks/use-downtime-bundle';
import { pageBundleQuery } from '../model/bundle-views';
import { comparisonHelp, NO_RUN_BASIS } from '../model/comparison-help';
import { previousWindow, type DowntimeFilters } from '../model/downtime-filters';
import { WindowColumn } from './window-column';

/** One name for the view and the card (page 16 ruling 4; was "Window comparison"). */
const TITLE = 'Previous-period comparison';

/** A window's data basis for the help: revision, runs, policy, coverage and as-of; "no calculation run"; null while unknown. */
function useWindowBasis(response: AnalyticsResponse<{ calculationRunIds: string[] }> | undefined, approvedOnly: boolean): string | null {
  const basis = useCausesBasis(response, approvedOnly);
  if (!response) return null;
  return response.data.calculationRunIds.length === 0 ? NO_RUN_BASIS : basis;
}

/**
 * Previous-period comparison (page 16 rulings 4, 6–9, 14–17): the chosen window (from the page snapshot) beside the
 * window of the same length before it — the same bundle request for the earlier window, so both sides follow the same
 * filters (schedule class included). One report card with its title for screen readers and one help button; each
 * column states its own approval and coverage; no difference is computed.
 */
export function CalendarComparison({ filters, bundle }: { filters: DowntimeFilters; bundle: DowntimeBundleResult }) {
  const env = useEventHubEnv();
  const previous = previousWindow(filters);
  const before = useDowntimeBundle(pageBundleQuery(previous, 'trends', 'calendar'), env.timezone);
  const previousBasis = useWindowBasis(before.data, filters.approvedOnly);
  const thisBasis = useWindowBasis(bundle.data, filters.approvedOnly);
  return (
    <Section framed titleHidden title={TITLE} help={comparisonHelp({ previousBasis, thisBasis })}>
      <div className="grid gap-4 md:grid-cols-2" data-testid="calendar-comparison">
        <WindowColumn side="previous" filters={previous} query={before} response={before.data} />
        <WindowColumn side="this" filters={filters} query={bundle} response={bundle.data} />
      </div>
    </Section>
  );
}
