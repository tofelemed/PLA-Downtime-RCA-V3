import type { ProductionEventView } from '@/api/v2/types/events';
import { Button } from '@/components/ui/button';
import { DurationText } from '@/features/ux-kit/duration-text';
import { labelOf, SCHEDULE_CLASS_LABELS } from '@/features/ux-kit/labels';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { StatusIcon } from '@/lib/icons';
import { isProductionLoss } from '../model/production-loss';

/** FE-06 inline "Code" on an uncoded row; it codes without opening the row. `label` names the row ("stop on …"). */
export function CodeButton({ event, label, onCode }: { event: ProductionEventView; label: string; onCode: (event: ProductionEventView) => void }) {
  return (
    <Button
      size="sm"
      variant="outline"
      className="h-7 px-2"
      data-testid="event-code"
      aria-label={`Code ${label}`}
      onClick={(e) => {
        e.stopPropagation();
        onCode(event);
      }}
    >
      Code
    </Button>
  );
}

export interface StopReasonCellProps {
  event: ProductionEventView;
  reasonName: (id: string | null | undefined) => string;
  /** the row's name for the Code button ("stop on HDPE Extruder 1, starting 29 Oct 09:30") */
  codeLabel: string;
  /** event writers only: the inline Code on an uncoded stop */
  onCode?: (event: ProductionEventView) => void;
}

/**
 * The Reason cell of a stop list (page 14 rulings 11, 12): the coding state lives here, once. A coded stop shows its
 * reason, with "Reviewed" beside it when the server says so; an uncoded stop the warning badge "Not coded" (glyph and
 * word), then Code for event writers. A coded or reviewed event without a reason code (a production output) reads
 * "No reason", never "—" (page 29 ruling 14).
 */
export function StopReasonCell({ event, reasonName, codeLabel, onCode }: StopReasonCellProps) {
  if (event.states.coding === 'uncoded') {
    return (
      <span className="flex flex-wrap items-center gap-2">
        <StatusBadge tone="warning" icon={toneIcon('warning')} data-testid="event-reason">
          Not coded
        </StatusBadge>
        {onCode && <CodeButton event={event} label={codeLabel} onCode={onCode} />}
      </span>
    );
  }
  return (
    <span className="flex flex-wrap items-center gap-2">
      {event.reasonCodeId ? (
        <span data-testid="event-reason">{reasonName(event.reasonCodeId)}</span>
      ) : (
        <span data-testid="event-reason" className="text-muted-foreground">
          No reason
        </span>
      )}
      {event.states.coding === 'reviewed' && (
        <StatusBadge tone="success" icon={toneIcon('success')}>
          Reviewed
        </StatusBadge>
      )}
    </span>
  );
}

/** An ongoing stop's duration (ruling 13): "Ongoing 1 h 20 min" from the server's elapsed seconds, info tone and the live glyph. */
export function OngoingText({ seconds }: { seconds: number | null | undefined }) {
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap text-info">
      <StatusIcon.live aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
      Ongoing <DurationText seconds={seconds} />
    </span>
  );
}

/**
 * An event's duration, or "Ongoing 1 h 20 min" with the live glyph while it runs (ruling 13); a production loss day has no
 * stop duration of its own and reads "Production day" (page 29 ruling 17; never on a list of stops).
 */
export function EventDuration({ event }: { event: ProductionEventView }) {
  if (isProductionLoss(event)) {
    return (
      <span data-testid="event-duration" className="text-muted-foreground">
        Production day
      </span>
    );
  }
  return <span data-testid="event-duration">{event.isOpen ? <OngoingText seconds={event.elapsedSeconds} /> : <DurationText seconds={event.durationSeconds} />}</span>;
}

/** The schedule class alone (ruling 9): a classification, so plain words, no badge. */
export function ScheduleClassCell({ scheduleClass }: { scheduleClass: string }) {
  return <span className="whitespace-nowrap">{labelOf(SCHEDULE_CLASS_LABELS, scheduleClass)}</span>;
}

/** The asset of a stop when one unit is chosen (ruling 10), or "—" when the stop names none. */
export function AssetCell({ name }: { name: string | null }) {
  return <span data-testid="event-asset">{name ?? '—'}</span>;
}
