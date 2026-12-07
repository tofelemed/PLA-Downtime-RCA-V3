import { EntityManager } from 'typeorm';
import { AccountingRevision } from '../accounting/entities/accounting-revision.entity';
import {
  Actor,
  publishWorkflowEvent,
  recordTransition,
  WORKFLOW_EVENTS,
} from './workflow-recorder';

/**
 * Ends an open revision (draft or in review) as `cancelled` (WF04): the approval action `cancel`, its audit row and
 * the `PeriodRevisionCancelled` message, in the caller's transaction. A user cancels a draft; a cadence switch or a
 * calendar rebuild cancels the open revision of a period it retires (P4 4.5).
 */
export async function cancelOpenRevision(
  manager: EntityManager,
  revision: AccountingRevision,
  actor: Actor,
  reason: string,
): Promise<void> {
  await manager.update(AccountingRevision, revision.id, {
    lifecycle: 'cancelled',
    cancelledBy: actor.userId,
    cancelledAt: new Date(),
    comment: reason,
    updatedBy: actor.userId,
  });
  await recordTransition(manager, {
    revision,
    action: 'cancel',
    from: revision.lifecycle,
    to: 'cancelled',
    actor,
    reason,
  });
  await publishWorkflowEvent(manager, revision, WORKFLOW_EVENTS.cancelled, {
    reason,
  });
}
