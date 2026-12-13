import type { ProductionEventView } from '@/api/v2/types/events';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { EventRcaChip } from '@/features/rca/components/event-rca-chip';
import { AccountingStateChip } from './accounting-state-chip';
import { StateBadges } from './state-badges';
import { ViewAccountingLink } from './view-accounting-button';

/**
 * C-9: the event's states as one inline row of chips ("Ongoing · Not coded"), the RCA state as the shared
 * RCA chip (G-4: a link to the investigation, nothing when there is no RCA), plus SME D5
 * "Repeat incident" when the stop is grouped with repeats (counted once in MTBF). The accounting chip is
 * left out while the accounting is a draft (the default, explained by the column header), so it only
 * stands out once a period is in review or approved. The chips wrap inside a bounded cell, so the table
 * keeps every column on screen instead of scrolling sideways.
 */
const RCA_DIMENSION = ['rca'] as const;
/** page 14 ruling 11: on a stop list the Duration says ongoing or ended and the Reason says the coding, so only the rest stays */
const STOP_LIST_OMIT = ['rca', 'physical', 'coding'] as const;
/** page 29 ruling 14: on the Event Hub list the Reason says the coding and the Duration says ongoing or ended */
const HUB_OMIT = ['rca', 'coding'] as const;

/** `full` (default): every chip; `stops` (page 14's stop lists); `hub` (the Event Hub list): superseded or retracted only. */
export type EventStateCellVariant = 'full' | 'stops' | 'hub';

const LIVE_STATES: readonly string[] = ['open', 'closed'];

function omittedOf(variant: EventStateCellVariant, event: ProductionEventView) {
  if (variant === 'stops') return STOP_LIST_OMIT;
  if (variant === 'full') return RCA_DIMENSION;
  return LIVE_STATES.includes(event.states.physical) ? STOP_LIST_OMIT : HUB_OMIT;
}

export interface EventStateCellProps {
  event: ProductionEventView;
  variant?: EventStateCellVariant;
  /** alias of `variant="stops"` (page 14) */
  stopList?: boolean;
  /**
   * opt-in (Event Hub list, 640–1279 px, fix round 2 of 29.3): one chip per line and no width of its own, so the chips
   * fold under the Kind cell and the table fits its card; default is the inline row in a 10–18 rem cell
   */
  stacked?: boolean;
}

const ROW_LAYOUT = 'flex min-w-[10rem] max-w-[18rem] flex-wrap items-center gap-1';
const STACKED_LAYOUT = 'mt-1 flex flex-col items-start gap-1';

export function EventStateCell({ event, variant, stopList = false, stacked = false }: EventStateCellProps) {
  const shown = variant ?? (stopList ? 'stops' : 'full');
  return (
    <span className={stacked ? STACKED_LAYOUT : ROW_LAYOUT} data-testid="event-state-cell">
      <StateBadges states={event.states} className="contents" omit={omittedOf(shown, event)} />
      {event.accountingState !== 'draft' && <AccountingStateChip event={event} />}
      <EventRcaChip rcaState={event.states.rca} caseId={event.rcaId} />
      {event.incidentId && (
        <StatusBadge tone="info" icon={toneIcon('info')} className="whitespace-nowrap" data-testid="event-incident" title="Repeat stops of one asset and reason, counted once in MTBF">
          Repeat incident
        </StatusBadge>
      )}
      <ViewAccountingLink event={event} look={shown === 'hub' ? 'badge' : 'row'} />
    </span>
  );
}
