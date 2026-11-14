import { Link } from 'react-router-dom';
import type { QueueItemView } from '@/api/v2/types/period-sla';
import { OverdueBadge, SlaBadges } from '@/features/plan-dashboard/sla/sla-badges';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { NO_UNIT_PLAN_TEXT, NoPlanLink } from './components/no-plan-notice';
import { queuePeriodHref, queueTaskText } from './model/queue-links';
import type { QueueGroupKey } from './my-queue-groups';

type Row = QueueItemView;

/** To do (ruling 7): the kind of work, neutral; an escalation names the role it reached, as information. */
export function QueueTaskBadge({ row }: { row: Row }) {
  const escalated = row.task === 'escalated';
  return (
    <StatusBadge tone={escalated ? 'info' : 'neutral'} icon={escalated ? toneIcon('info') : undefined} data-testid="queue-task" data-task={row.task}>
      {queueTaskText(row)}
    </StatusBadge>
  );
}

/** The Period (ruling 8): the link to the period (its click does not bubble), or the text and why it has no target (36.1). */
export function QueuePeriodLink({ row, text }: { row: Row; text: string }) {
  const href = queuePeriodHref(row);
  if (!href) {
    return (
      <span className="inline-grid gap-0.5">
        <span>{text}</span>
        <NoPlanLink text={NO_UNIT_PLAN_TEXT} />
      </span>
    );
  }
  return (
    <Link to={href} className="underline" onClick={(event) => event.stopPropagation()}>
      {text}
    </Link>
  );
}

interface DueProps {
  row: Row;
  due: string;
  group: QueueGroupKey;
  /** a stacked row has no column heading, so the time says "Due" */
  stacked?: boolean;
}

/**
 * Due, page 9's Due cell (ruling 6): the current stage's due time (none while waiting for data), Overdue beside it
 * outside the Overdue group; then waiting, escalation (unless the To do names it) and rejections. Server verdicts only.
 */
export function QueueDueCell({ row, due, group, stacked = false }: DueProps) {
  const time = row.onHold ? null : due;
  const overdue = row.overdue && group !== 'overdue';
  return (
    <span className="inline-grid justify-items-start gap-0.5" data-testid="queue-due">
      {(time || overdue) && (
        <span className="inline-flex flex-wrap items-center gap-1.5">
          {time && <span className="whitespace-nowrap">{stacked ? `Due ${time}` : time}</span>}
          {overdue && <OverdueBadge />}
        </span>
      )}
      <SlaBadges sla={row} omitOverdue omitEscalation={row.task === 'escalated'} />
    </span>
  );
}
