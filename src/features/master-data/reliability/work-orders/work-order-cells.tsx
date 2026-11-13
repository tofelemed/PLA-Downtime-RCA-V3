import { Link } from 'react-router-dom';
import type { WorkOrderOperationView } from '@/api/v2/types/reliability';
import { DurationText } from '@/features/ux-kit/duration-text';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { cn } from '@/lib/utils';

const LINK_CLASS = 'font-medium text-primary underline-offset-2 hover:underline';

interface OperationProps {
  operation: WorkOrderOperationView;
}

/** The work-order and operation numbers in the identifier style (design system §8); `strong` names a stacked row. */
export function OperationNumbers({ operation, strong = false }: OperationProps & { strong?: boolean }) {
  return <span className={cn('whitespace-nowrap font-mono', strong && 'font-medium')}>{`${operation.workOrderId} / ${operation.operationId}`}</span>;
}

/** The numbers, then the operation's own CMMS text muted under them when it was sent (page 26 Ask 1, ruling 9). */
export function WorkOrderCell({ operation }: OperationProps) {
  return (
    <>
      <OperationNumbers operation={operation} />
      {operation.description && <span className="block text-xs text-muted-foreground">{operation.description}</span>}
    </>
  );
}

/** "45 min · Permit to work", exact seconds on hover (ruling 11); "—" without waiting. */
export function WaitingCell({ operation }: OperationProps) {
  if (operation.waitingSeconds <= 0) return <>—</>;
  return (
    <span>
      <DurationText seconds={operation.waitingSeconds} />
      {operation.waitingReason && ` · ${operation.waitingReason}`}
    </span>
  );
}

/** "Waiting 45 min" for a stacked row's line (its reason follows as the next fact). */
export function WaitedFor({ operation }: OperationProps) {
  return (
    <span>
      Waiting <DurationText seconds={operation.waitingSeconds} />
    </span>
  );
}

/**
 * The way to the operation's stop (its Repair tab): "Open ↗" named "Open the stop" in the wide table, where the heading
 * says Stop (ruling 12), or "Open the stop ↗" on a stacked row; "Not linked" when no stop was found.
 */
export function StopCell({ operation, words }: OperationProps & { words: 'Open' | 'Open the stop' }) {
  if (!operation.eventId) return <span className="text-muted-foreground">Not linked</span>;
  return (
    <Link className={LINK_CLASS} to={`/events/${operation.eventId}?tab=repair`} aria-label={words === 'Open' ? 'Open the stop' : undefined}>
      {words}
      <ExitGlyph />
    </Link>
  );
}
