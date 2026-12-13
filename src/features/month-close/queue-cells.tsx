import type { QueueItemView } from '@/api/v2/types/period-sla';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { OverdueBadge, SlaBadges } from '@/features/plan-dashboard/sla/sla-badges';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { namesEscalationRole, queueTaskText, recomputesStale, staleTaskText } from './model/queue-links';
import type { QueueGroupKey } from './my-queue-groups';

type Row = QueueItemView;

/**
 * To do (ruling 7): the kind of work, neutral; an escalation, as information, names the role only for its holder (36.2).
 * A stale submission (owner P02 D11) reads "Recompute" for a period writer, else "Waiting for recompute".
 */
export function QueueTaskBadge({ row }: { row: Row }) {
  const { roles, canWritePeriods } = useCapabilities();
  const stale = staleTaskText(row, canWritePeriods);
  const escalated = !stale && row.task === 'escalated';
  const task = stale ? (recomputesStale(row, canWritePeriods) ? 'recompute' : 'waiting') : row.task;
  return (
    <StatusBadge tone={escalated ? 'info' : 'neutral'} icon={escalated ? toneIcon('info') : undefined} data-testid="queue-task" data-task={task}>
      {stale ?? queueTaskText(row, roles)}
    </StatusBadge>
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
 * outside the Overdue group; then waiting, escalation (unless the To do names its role, 36.2) and rejections. Server
 * verdicts only.
 */
export function QueueDueCell({ row, due, group, stacked = false }: DueProps) {
  const { roles } = useCapabilities();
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
      <SlaBadges sla={row} omitOverdue omitEscalation={namesEscalationRole(row, roles)} />
    </span>
  );
}
