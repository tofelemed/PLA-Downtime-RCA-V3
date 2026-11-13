import { PlanVersion } from './entities/plan-version.entity';

export interface ApprovalColumnsInput {
  actorId: string | null;
  /** the plan's earlier approved version, now superseded */
  supersededId: string | null;
  /** the approver's optional reason */
  reason: string | null;
  at: Date;
}

/**
 * The columns an approval writes on the version (PLAN04). The approver's reason goes to its own column, so the
 * author's change reason stays in the history under the author's name (owner D21, page 34 Ask 34.1); before, an
 * approval reason replaced it.
 */
export function approvalColumns(
  input: ApprovalColumnsInput,
): Partial<PlanVersion> {
  return {
    approvalState: 'approved',
    approvedBy: input.actorId,
    approvedAt: input.at,
    supersedesVersionId: input.supersededId,
    approvalReason: input.reason?.trim() || null,
    updatedBy: input.actorId,
  };
}
