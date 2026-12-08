import { EntityManager, IsNull, Not } from 'typeorm';
import { AccountingRevision } from '../accounting/entities/accounting-revision.entity';
import { appendAudit } from '../common/audit/audit-trail';
import { PeriodChangeProposal } from './entities/period-change-proposal.entity';
import { Actor } from './workflow-recorder';

/** Why a system proposal closes on its own (P7 ruling, 5.5 T5.1). */
export const FIGURES_UNCHANGED =
  'figures unchanged: the new inputs give the approved figures (no restatement)';

/**
 * P7 ruling: the inputs of an approved period changed again and now give the approved figures, so its open system
 * proposal (one the service raised, not a person) is dismissed with the reason, audited. A manual proposal stays:
 * a person asked for that correction.
 */
export async function dismissEqualFigures(
  manager: EntityManager,
  approved: AccountingRevision,
  actor: Actor,
): Promise<void> {
  const open = await manager.findOneBy(PeriodChangeProposal, {
    approvedRevisionId: approved.id,
    state: 'open',
    inputHash: Not(IsNull()),
  });
  if (!open || open.detail?.manual) return;
  await manager.update(PeriodChangeProposal, open.id, {
    state: 'dismissed',
    resolvedBy: actor.userId,
    resolvedAt: new Date(),
    resolutionReason: FIGURES_UNCHANGED,
    updatedBy: actor.userId,
  });
  await appendAudit(manager, [
    {
      tenantId: open.tenantId,
      actorId: actor.userId,
      service: actor.service,
      action: 'period_change_proposal.dismissed',
      entityType: 'period_change_proposal',
      entityId: open.id,
      reason: FIGURES_UNCHANGED,
      correlationId: actor.correlationId,
      detail: {
        from: 'open',
        to: 'dismissed',
        approvedRevisionId: approved.id,
      },
    },
  ]);
}
