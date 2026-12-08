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

interface Compared {
  period: ProductionPeriod;
  before: Record<string, unknown>;
  after: Record<string, unknown>;
}

/**
 * Late corrections (WF04, plan 2.8 step 5), called by the 2.5 run inside its transaction when the inputs
 * of a period differ from the run of its latest revision and that revision is not a draft (drafts are
 * simply recalculated, their decisions kept): an in-review revision is marked stale (approve then answers
 * 409 STALE_SUBMISSION, T34); an approved revision is never touched (the database keeps it immutable) — its change
 * proposal opens or is refreshed with the approved figures and a preview from the new inputs (T35), and the open
 * proposal is what marks the approved period stale. Same hash → nothing; P7 ruling (5.5 T5.1): a new hash whose
 * preview has the submitted or approved figures (an event's new description, a linked investigation) neither marks
 * an in-review revision stale (exit fix wave 14) nor raises a proposal, and dismisses an open system proposal.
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
    if (revision.lifecycle !== 'in_review' && revision.lifecycle !== 'approved')
      return;
    if (revision.lifecycle === 'in_review' && revision.isStale) return;
    const compared = await this.compare(manager, revision, change);
    // a revision without a calculation (an excluded day submitted as such) has no figures to keep
    const unchanged =
      revision.inputHash !== null &&
      sameFigures(compared.before, compared.after);
    if (revision.lifecycle === 'in_review') {
      if (!unchanged) await this.markStale(manager, revision, change);
      return;
    }
    if (unchanged) {
      await dismissEqualFigures(manager, revision, serviceActor(SERVICE));
      return;
    }
    await this.propose(manager, revision, change, compared);
  }

  /** The revision's figures (before) and the figures the new inputs give it (after), as a proposal shows them. */
  private async compare(
    manager: EntityManager,
    revision: AccountingRevision,
    change: InputsChange,
  ): Promise<Compared> {
    const period = await manager.findOneByOrFail(ProductionPeriod, {
      id: revision.periodId,
    });
    const state = await loadRevisionState(
      manager,
      period,
      revision,
      this.policies,
    );
    const after = afterOf(state, {
      preview: change.preview(),
      inputHash: change.inputHash,
      causeCoding: await approvedCauseCoding(manager, state),
      valuation: change.valuation,
    });
    return { period, before: beforeOf(state), after };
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
    { period, before, after }: Compared,
  ): Promise<void> {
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
