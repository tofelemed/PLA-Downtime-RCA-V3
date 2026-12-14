import { Link } from 'react-router-dom';
import type { WorkOrderOperationView } from '@/api/v2/types/reliability';
import { DurationText } from '@/features/ux-kit/duration-text';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { stopRepairHref } from './work-order-names';

const LINK_CLASS = 'font-medium text-primary underline-offset-2 hover:underline';
const ROW_LINK_CLASS = 'rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

interface OperationProps {
  operation: WorkOrderOperationView;
}

/** The work-order and operation numbers in the identifier style (design system §8); `strong` names a stacked row. */
export function OperationNumbers({ operation, strong = false }: OperationProps & { strong?: boolean }) {
  return <span className={'whitespace-nowrap font-mono'}>{`${operation.workOrderId} / ${operation.operationId}`}</span>;
}

/** "45 min", exact seconds on hover (ruling 11); "—" without waiting. Its reason has a cell of its own. */
export function WaitingCell({ operation }: OperationProps) {
  if (operation.waitingSeconds <= 0) return <>—</>;
  return <DurationText seconds={operation.waitingSeconds} />;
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
 * The work-order number in the identifier style; on a linked row the keyboard path to its stop's Repair tab, plain as
 * the rest of the row (the whole row opens it, owner 14 Dec 2026).
 */
export function WorkOrderNumber({ operation, linked }: OperationProps & { linked: boolean }) {
  const text = <span className="whitespace-nowrap font-mono">{operation.workOrderId}</span>;
  if (!linked || !operation.eventId) return text;
  return (
    <Link to={stopRepairHref(operation.eventId)} className={ROW_LINK_CLASS} title="Open the stop">
      {text}
    </Link>
  );
}

/** Whether the operation found its stop: "Linked" (the row opens it) or "Not linked". */
export function StopState({ operation }: OperationProps) {
  return operation.eventId ? <>Linked</> : <span className="text-muted-foreground">Not linked</span>;
}

/** A stacked row's way to its stop: "Open the stop ↗", or "Not linked" when no stop was found. */
export function StopCell({ operation }: OperationProps) {
  if (!operation.eventId) return <span className="text-muted-foreground">Not linked</span>;
  return (
    <Link className={LINK_CLASS} to={stopRepairHref(operation.eventId)}>
      Open the stop
      <ExitGlyph />
    </Link>
  );
}
