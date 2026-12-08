import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { AccountingRevision } from '../accounting/entities/accounting-revision.entity';
import {
  AccountingRevisionHooks,
  InputsChange,
} from '../accounting/revision-hooks';
import { AccountingPoliciesService } from '../periods/accounting-policies.service';
import { ProductionPeriod } from '../periods/entities/production-period.entity';
import {
  afterOf,
  beforeOf,
  triggerOf,
  upsertProposal,
} from './proposal-writer';
import { approvedCauseCoding } from './proposal-coding';
import { dismissEqualFigures } from './proposal-dismissal';
import { sameFigures } from './proposal-figures';
import { loadRevisionState } from './revision-state';
import {
  publishWorkflowEvent,
  recordTransition,
  serviceActor,
  WORKFLOW_EVENTS,
} from './workflow-recorder';

const SERVICE = 'accounting-run';

/**
 * Late corrections (WF04, plan 2.8 step 5), called by the 2.5 run inside its transaction when the inputs
 * of a period differ from the run of its latest revision and that revision is not a draft (drafts are
 * simply recalculated, their decisions kept): an in-review revision is marked stale (approve then answers
 * 409 STALE_SUBMISSION, T34); an approved revision is never touched (the database keeps it immutable) — its change
 * proposal opens or is refreshed with the approved figures and a preview from the new inputs (T35), and the open
 * proposal is what marks the approved period stale. Same hash → nothing; P7 ruling (5.5 T5.1): a new hash whose
 * preview has the approved figures raises no proposal and dismisses an open system proposal (figures unchanged).
 */
@Injectable()
export class WorkflowRevisionHooks extends AccountingRevisionHooks {
  constructor(private readonly policies: AccountingPoliciesService) {
    super();
  }

  async onInputsChanged(
    manager: EntityManager,
    revision: AccountingRevision,
    change: InputsChange,
  ): Promise<void> {
    if (revision.inputHash === change.inputHash) return;
    if (revision.lifecycle === 'in_review') {
      await this.markStale(manager, revision, change);
      return;
    }
    if (revision.lifecycle === 'approved') {
      await this.propose(manager, revision, change);
    }
  }

  private async markStale(
    manager: EntityManager,
    revision: AccountingRevision,
    change: InputsChange,
  ): Promise<void> {
    if (revision.isStale) return;
    const reason = `inputs changed after submission (${change.trigger.reason})`;
    await manager.update(AccountingRevision, revision.id, {
      isStale: true,
      staleReason: reason,
    });
    await recordTransition(manager, {
      revision,
      action: 'stale',
      from: 'in_review',
      to: 'in_review',
      actor: serviceActor(SERVICE),
      reason,
      submittedHash: revision.submittedHash,
      beforeHash: revision.inputHash,
      afterHash: change.inputHash,
    });
    await publishWorkflowEvent(manager, revision, WORKFLOW_EVENTS.stale, {
      reason,
    });
  }

  private async propose(
    manager: EntityManager,
    approved: AccountingRevision,
    change: InputsChange,
  ): Promise<void> {
    const period = await manager.findOneByOrFail(ProductionPeriod, {
      id: approved.periodId,
    });
    const state = await loadRevisionState(
      manager,
      period,
      approved,
      this.policies,
    );
    const before = beforeOf(state);
    const after = afterOf(state, {
      preview: change.preview(),
      inputHash: change.inputHash,
      causeCoding: await approvedCauseCoding(manager, state),
      valuation: change.valuation,
    });
    // an approved revision without a calculation (an excluded day approved as such) has no figures to keep
    if (approved.inputHash !== null && sameFigures(before, after)) {
      await dismissEqualFigures(manager, approved, serviceActor(SERVICE));
      return;
    }
    await upsertProposal(
      manager,
      {
        period,
        approved,
        trigger: triggerOf(change.trigger.reason),
        inputHash: change.inputHash,
        before,
        after,
        detail: { reason: change.trigger.reason },
      },
      serviceActor(SERVICE),
    );
  }
}
