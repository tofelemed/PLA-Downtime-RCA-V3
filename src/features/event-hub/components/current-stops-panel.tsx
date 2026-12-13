import { Link, useLocation } from 'react-router-dom';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import type { ProductionEventView } from '@/api/v2/types/events';
import { Button } from '@/features/ux-kit/controls/button';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Section } from '@/features/ux-kit/page-layout';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { useCalendarPreference } from '@/lib/dates';
import { currentStopsHelp } from '../model/event-hub-help';
import { stopSinceText } from '../model/stop-since';
import { useCurrentStops } from '../hooks/use-current-stops';
import { usePrefetchEvent } from '../hooks/use-prefetch-event';
import { useEventHubEnv } from '../use-event-hub-env';
import { OngoingText } from './stop-list-cells';
import { UnitLabel } from './unit-label';

export interface CurrentStopsPanelProps {
  unitIds: readonly string[];
  onClose: (event: ProductionEventView) => void;
  /** FE-06 inline "Code" (absent: no Code button) */
  onCode?: (event: ProductionEventView) => void;
  /** opt-in: the quiet line when nothing is open (default "Current stops: none open.", page 13 F4's words) */
  emptyLine?: string;
}

/** Page 13 F4's words, now the panel's default (page 29 ruling 9). */
const NONE_OPEN = 'Current stops: none open.';

/**
 * The stops of the chosen units running now (§16.2 current stops; stops only, page 29 Ask 1), independent of the list
 * window: the report card "Current stops" with its help, cards filling the width (the cards are the count), or one quiet
 * line when none is running. Shared with the Downtime overview (page 13).
 */
export function CurrentStopsPanel({ unitIds, onClose, onCode, emptyLine = NONE_OPEN }: CurrentStopsPanelProps) {
  const query = useCurrentStops(unitIds);
  const stops = flattenPages(query.data?.pages);
  const state = dataStateOf(query, { isEmpty: stops.length === 0 });
  if (state === 'empty') {
    return (
      <p className="rounded-md border px-3 py-2 text-sm font-medium" data-testid="current-stops" data-empty="true">
        {emptyLine}
      </p>
    );
  }
  return (
    <Section framed title="Current stops" help={currentStopsHelp()}>
      <div data-testid="current-stops" className="space-y-2">
        <DataState state={state} error={query.error} onRetry={() => query.refetch()}>
          {/* cards side by side, as many as fit the width (one column in a narrow side panel) */}
          <ul className="grid gap-2 [grid-template-columns:repeat(auto-fill,minmax(17rem,1fr))]">
            {stops.map((stop) => (
              <CurrentStop key={stop.id} stop={stop} onClose={onClose} onCode={onCode} />
            ))}
          </ul>
        </DataState>
        {query.hasNextPage && (
          <Button size="sm" variant="outline" disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
            Show more ongoing stops
          </Button>
        )}
      </div>
    </Section>
  );
}

export interface CurrentStopProps {
  stop: ProductionEventView;
  onClose: CurrentStopsPanelProps['onClose'];
  onCode?: CurrentStopsPanelProps['onCode'];
}

/** The reason, or the warning badge "Not coded" (page 29 Ask 2; one word with the list and the analysis screens). */
function StopReason({ stop }: { stop: ProductionEventView }) {
  const env = useEventHubEnv();
  if (stop.reasonCodeId) return <div className="text-sm">{env.reasonName(stop.reasonCodeId)}</div>;
  return (
    <div>
      <StatusBadge tone="warning" icon={toneIcon('warning')}>
        Not coded
      </StatusBadge>
    </div>
  );
}

/** One running stop as a small card: unit, elapsed time, since when, the reason or "Not coded", then Open, Close stop and Code. */
export function CurrentStop({ stop, onClose, onCode }: CurrentStopProps) {
  const { canWriteEvents } = useCapabilities();
  const env = useEventHubEnv();
  const pref = useCalendarPreference();
  const { prefetch } = usePrefetchEvent();
  const location = useLocation();
  return (
    <li className="grid gap-1 rounded-md border p-2.5 text-sm" data-testid="current-stop" data-event-id={stop.id}>
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium"><UnitLabel unitId={stop.unitId} /></span>
        <span data-testid="current-stop-elapsed" className="tabular-nums">
          <OngoingText seconds={stop.elapsedSeconds} />
        </span>
      </div>
      <div className="text-xs text-muted-foreground">
        {stopSinceText(stop.startTime, new Date().toISOString(), { timeZone: env.timezone, ...pref })}
      </div>
      <StopReason stop={stop} />
      <div className="mt-0.5 flex flex-wrap gap-2">
        <Button size="sm" variant="outline" asChild>
          <Link to={`/events/${stop.id}`} state={{ listSearch: `${location.pathname}${location.search}` }} onMouseEnter={() => prefetch(stop.id)}>
            Open
          </Link>
        </Button>
        {canWriteEvents && (
          <Button size="sm" variant="outline" onClick={() => onClose(stop)} data-testid="current-stop-close">
            Close stop
          </Button>
        )}
        {canWriteEvents && onCode && (
          <Button size="sm" variant="outline" onClick={() => onCode(stop)} data-testid="current-stop-code">
            Code
          </Button>
        )}
      </div>
    </li>
  );
}
