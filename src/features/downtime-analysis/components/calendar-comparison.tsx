import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { Section } from '@/features/ux-kit/page-layout';
import { useDowntimeBundle, type DowntimeBundleResult } from '../hooks/use-downtime-bundle';
import { pageBundleQuery } from '../model/bundle-views';
import { comparisonHelp } from '../model/comparison-help';
import { previousWindow, type DowntimeFilters } from '../model/downtime-filters';
import { WindowColumn } from './window-column';

/** One name for the view and the card (page 16 ruling 4; was "Window comparison"). */
const TITLE = 'Previous-period comparison';
const HELP = comparisonHelp();

/**
 * Previous-period comparison (page 16 rulings 4, 6–8, 14–17; owner 13 Dec 2026): the chosen window (from the page
 * snapshot) beside the window of the same length before it — the same bundle request for the earlier window, so both
 * sides follow the same filters (schedule class included). One card, its title for screen readers and one "?" with the
 * formulas only; each column states its own approval and its own "!"; no difference is computed.
 */
export function CalendarComparison({ filters, bundle }: { filters: DowntimeFilters; bundle: DowntimeBundleResult }) {
  const env = useEventHubEnv();
  const previous = previousWindow(filters);
  const before = useDowntimeBundle(pageBundleQuery(previous, 'trends', 'calendar'), env.timezone);
  return (
    <Section framed titleHidden title={TITLE} help={HELP}>
      <div className="grid gap-4 md:grid-cols-2" data-testid="calendar-comparison">
        <WindowColumn side="previous" filters={previous} query={before} response={before.data} />
        <WindowColumn side="this" filters={filters} query={bundle} response={bundle.data} />
      </div>
    </Section>
  );
}
