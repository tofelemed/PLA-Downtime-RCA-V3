import { useProductionEvents } from '@/api/v2/queries/production-events';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import { KpiCard } from '@/features/ux-kit/kpi-card';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { EntityIcon } from '@/lib/icons';
import { toCodeFilters, toEventQuery, type EventFilterState } from '../model/event-filters';
import { toEventSearchParams } from '../model/event-url';
import { useEventHubEnv } from '../use-event-hub-env';

/** One page of events is enough for a window of a few weeks; beyond it the tile says "+". */
const PAGE_SIZE = 100;

/** The card's words per plant basis (page 29 ruling 8, Ask 3); the caption is its hover line. */
const WORDS = {
  declared: { title: 'Production loss days to code', caption: 'Production loss days of these units and window still without a reason; opens them', testId: 'quick-stats-production-loss' },
  computed: { title: 'Stops to code', caption: 'Stops of these units and window still without a reason; opens them', testId: 'quick-stats-stops-to-code' },
} as const;

export interface ToCodeTileProps {
  filters: EventFilterState;
  /** declared plant: production loss days without a reason; otherwise stops without one */
  declared: boolean;
}

/**
 * How many events of the chosen units and window still wait for a reason, from the To code query: production loss days
 * on a declared plant, stops elsewhere (Ask 3). A count only, the length of one listed page with "+" past it, as a P01
 * KPI card: the whole card applies To code to the list below.
 */
export function ToCodeTile({ filters, declared }: ToCodeTileProps) {
  const { number } = useNumberFormat();
  const env = useEventHubEnv();
  const toCode = toCodeFilters(filters, declared);
  const query = useProductionEvents({ ...toEventQuery(toCode), limit: PAGE_SIZE }, env.timezone);
  const count = flattenPages(query.data?.pages).length;
  const value = query.isLoading ? '…' : query.isError ? null : `${number(count)}${query.hasNextPage ? '+' : ''}`;
  const words = declared ? WORDS.declared : WORDS.computed;
  return (
    <KpiCard
      label={words.title}
      value={value}
      to={{ search: `?${toEventSearchParams(toCode).toString()}` }}
      icon={EntityIcon.code}
      iconTone="warning"
      caption={words.caption}
      testId={words.testId}
    />
  );
}
