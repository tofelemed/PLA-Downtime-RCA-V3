import { usePeriodSummaries } from '@/api/v2/queries/period-overview';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import type { ProductionEventView } from '@/api/v2/types/events';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { EntityIcon } from '@/lib/icons';
import { periodsText } from '../model/event-header';
import { useEventHubEnv } from '../use-event-hub-env';
import { ImpactedPeriodsList } from './impacted-periods-preview';
import { ControlPlaceProvider } from '@/features/ux-kit/controls/control-place';

const TITLE = 'Periods this event touches';

/** The event's interval as the periods list asks for it (an open event runs to its as-of instant), so both share one query. */
const intervalOf = (event: ProductionEventView) => ({ from: event.startTime, to: event.endTime ?? event.asOf });

/** "2 periods" from the same query as the list; nothing while it loads or fails (the list then says why). */
function usePeriodCount(event: ProductionEventView): string | null {
  const env = useEventHubEnv();
  const { from, to } = intervalOf(event);
  const query = usePeriodSummaries({ unitIds: [event.unitId], from, to }, env.timezone);
  if (!query.data) return null;
  return periodsText(flattenPages(query.data.pages).length, Boolean(query.hasNextPage));
}

export interface PeriodsLabelProps {
  event: ProductionEventView;
  /** open on arrival: old `?tab=periods` links (page 30 Ask 2) */
  defaultOpen?: boolean;
}

/**
 * "Periods this event touches" as a label in the event's label row (owner 13 Dec 2026, was a card): "2 periods" opens a
 * small popover with each period, its time and accounting workflow, linked to its workspace.
 */
export function PeriodsLabel({ event, defaultOpen = false }: PeriodsLabelProps) {
  const text = usePeriodCount(event);
  const { from, to } = intervalOf(event);
  if (!text) return null;
  return (
    <Popover defaultOpen={defaultOpen}>
      <PopoverTrigger asChild>
        <button type="button" aria-label={`${TITLE}: ${text}`} className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" data-testid="periods-label">
          <StatusBadge tone="neutral" icon={EntityIcon.periodAccounting} className="cursor-pointer hover:bg-surface-hover">
            {text}
          </StatusBadge>
        </button>
      </PopoverTrigger>
      <PopoverContent id="periods" role="dialog" aria-label={TITLE} align="start" className="w-auto min-w-[18rem] max-w-[calc(100vw-16px)] space-y-2 p-3" data-testid="impacted-periods">
        <ControlPlaceProvider place={null}>
          <h2 className="text-sm font-semibold">{TITLE}</h2>
          <ImpactedPeriodsList unitId={event.unitId} from={from} to={to} />
        </ControlPlaceProvider>
      </PopoverContent>
    </Popover>
  );
}
