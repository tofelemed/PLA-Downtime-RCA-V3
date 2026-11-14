import {
  ConflictException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { assertRevision } from '../common/concurrency/revision';
import { RequestContext } from '../common/context/request-context';
import { withDecision, withProposal } from '../domain/rca/baseline-correction';
import { RcaAction } from '../rca/entities/rca-action.entity';
import {
  RcaBaselineCorrectionDto,
  RcaBaselineDecisionDto,
} from '../v2/rca/rca-actions-v2.dto';
import { RcaActionV2View } from './rca-action.view';
import { childAudit, recordRcaAudit } from './rca-audit';
import { RcaActionsService } from './rca-actions.service';
import { scopeOf } from './rca-scope';

type Target = { id: string; expectedRowVersion: number };

/**
 * CA3 baseline corrections: the computed baseline is kept; a writer proposes a corrected value with its
 * reason (e.g. a duplicate record), and someone other than the proposer — a manager approver — approves
 * or rejects it. An approved correction replaces the counted value in the verdict and the realized
 * difference, and the action is evaluated again; the original count and the explanation stay on the action.
 * Owner, 14 Nov 2026: the approved correction stays in force (and the results worked out from it stay)
 * while a newer proposal waits or after it is rejected; only approving the newer one replaces it.
 */
@Injectable()
export class RcaBaselineCorrectionsService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly actions: RcaActionsService,
  ) {}

  propose(
    context: RequestContext,
    target: Target,
    body: RcaBaselineCorrectionDto,
  ): Promise<RcaActionV2View> {
    const scope = scopeOf(context);
    const now = new Date();
    return this.dataSource.transaction(async (manager) => {
      const { action } = await this.actions.lockAction(
        manager,
        scope,
        target.id,
      );
      assertRevision(action.rowVersion, target.expectedRowVersion);
      const before = { ...action };
      if (
        !action.baseline ||
        action.baseline.declared ||
        !action.baseline.window
      ) {
        throw new ConflictException({
          code: 'BASELINE_NOT_COMPUTED',
          message:
            'only a baseline computed from history can be corrected; plan the verification first',
        });
      }
      action.baseline = withProposal(action.baseline, {
        value: body.value,
        reason: body.reason.trim(),
        proposedBy: scope.userId,
        at: now,
      });
      const saved = await manager.getRepository(RcaAction).save(action);
      await recordRcaAudit(manager, scope, [
        childAudit(
          'rca_action',
          'baseline_correction_proposed',
          { before, after: saved },
          body.reason,
        ),
      ]);
      return this.actions.view(manager, saved, now);
    });
  }

  decide(
    context: RequestContext,
    target: Target,
    body: RcaBaselineDecisionDto,
  ): Promise<RcaActionV2View> {
    const scope = scopeOf(context);
    const now = new Date();
    return this.dataSource.transaction(async (manager) => {
      const { action } = await this.actions.lockAction(
        manager,
        scope,
        target.id,
      );
      assertRevision(action.rowVersion, target.expectedRowVersion);
      const before = { ...action };
      const correction = action.baseline?.correction;
      if (!action.baseline || correction?.status !== 'pending') {
        throw new ConflictException({
          code: 'NO_PENDING_CORRECTION',
          message: 'the baseline has no correction waiting for a decision',
        });
      }
      if (
        !context.isSuperAdmin &&
        correction.proposedBy &&
        correction.proposedBy === scope.userId
      ) {
        throw new ForbiddenException({
          code: 'SEPARATION_OF_DUTIES',
          message:
            'a baseline correction is decided by someone other than its proposer',
        });
      }
      action.baseline = withDecision(action.baseline, {
        approve: body.approve,
        decidedBy: scope.userId,
        note: body.note?.trim() || null,
        at: now,
      });
      // a new correction in force: evaluate again; a rejection leaves the results of the one in force
      if (body.approve) action.postAction = null;
      const saved = await manager.getRepository(RcaAction).save(action);
      await recordRcaAudit(manager, scope, [
        childAudit(
          'rca_action',
          body.approve
            ? 'baseline_correction_approved'
            : 'baseline_correction_rejected',
          { before, after: saved },
          body.note,
        ),
      ]);
      return this.actions.view(manager, saved, now);
    });
  }
}
