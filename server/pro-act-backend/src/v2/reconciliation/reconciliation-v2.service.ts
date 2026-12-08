import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { AccountingRevision } from '../../accounting/entities/accounting-revision.entity';
import {
  RequestContext,
  requireTenantId,
} from '../../common/context/request-context';
import { scopedQuery } from '../../common/query/scoped-query';
import { AccountingPoliciesService } from '../../periods/accounting-policies.service';
import { ProductionPeriod } from '../../periods/entities/production-period.entity';
import { notFound } from '../../profiles/profile-errors';
import { ApprovalAction } from '../../reconciliation/entities/approval-action.entity';
import { PeriodChangeProposal } from '../../reconciliation/entities/period-change-proposal.entity';
import {
  latestRevision,
  periodInScope,
  publishedRevision,
} from '../../reconciliation/revision-access';
import { bridgeReviewOf } from '../../reconciliation/bridge-review';
import { loadCodingGate } from '../../reconciliation/coding-gate.loader';
import { loadRevisionState } from '../../reconciliation/revision-state';
import { revisionStatement } from '../loss-statement/revision-statement';
import { reversibleKindsOf } from '../../periods/reconciliation-options';
import { toleranceJustification } from '../../uncertainty/tolerance-justification';
import { keysetPage } from '../common/keyset-page';
import { ReversibleLineV2View, reversibleLines } from './reversible-lines';
import { loadApprovedValuation } from './approved-valuation-view';
import {
  loadCandidateDerivations,
  scaledSliceIds,
} from './candidate-derivation';
import { loadEventRca, rcaEventIdsOf } from './event-rca';
import { monthCloseStateOf } from './month-close-state';
import { selfDecidedActionIds } from './action-self-decisions';
import { proposalAfterValues } from './proposal-after-values';
import { listResponse, ListResponse, ListScope } from '../common/response';
import { revisionDeclaredTarget } from '../periods/period-declared-target';
import {
  ReconciliationQueryDto,
  WorkflowListQueryDto,
  ChangeProposalListQueryDto,
} from './reconciliation-v2.dto';
import {
  ApprovalActionV2View,
  ChangeProposalV2View,
  ReconciliationV2View,
  toApprovalActionView,
  toProposalView,
  toReconciliationView,
} from './reconciliation-v2.view';

/**
 * v2 reads of plan 2.8: the reconciliation editor's view of a revision (current, published or numbered),
 * a period's approval history and its change proposals (keyset, newest first), one proposal. Tenant and
 * unit scope from identity; foreign or out-of-scope ids are 404. Reads never write.
 */
@Injectable()
export class ReconciliationV2Service {
  constructor(
    @InjectRepository(ProductionPeriod)
    private readonly periods: Repository<ProductionPeriod>,
    private readonly policies: AccountingPoliciesService,
  ) {}

  async view(
    context: RequestContext,
    periodId: string,
    query: ReconciliationQueryDto = {},
  ): Promise<ReconciliationV2View> {
    const manager = this.periods.manager;
    const period = await periodInScope(manager, context, periodId);
    const revision = await this.revisionOf(manager, period, query);
    return this.render(manager, period, revision);
  }

  /** The view of a known revision (command responses). */
  async viewOf(
    context: RequestContext,
    revision: AccountingRevision,
  ): Promise<ReconciliationV2View> {
    const manager = this.periods.manager;
    const period = await periodInScope(manager, context, revision.periodId);
    return this.render(manager, period, revision);
  }

  async approvalActions(
    context: RequestContext,
    periodId: string,
    query: WorkflowListQueryDto,
  ): Promise<ListResponse<ApprovalActionV2View>> {
    const manager = this.periods.manager;
    const period = await periodInScope(manager, context, periodId);
    const qb = scopedQuery(manager.getRepository(ApprovalAction), 'a', {
      context,
    }).andWhere('a.periodId = :periodId', { periodId: period.id });
    const page = await keysetPage(qb, {
      alias: 'a',
      property: 'createdAt',
      direction: 'DESC',
      cursor: query.cursor,
      limit: query.limit,
    });
    const self = await selfDecidedActionIds(
      manager,
      period.tenantId,
      page.items,
    );
    return listResponse(
      page.items.map((a) => toApprovalActionView(a, self.has(a.id))),
      page.nextCursor,
      this.scope(context, period),
    );
  }

  async proposals(
    context: RequestContext,
    periodId: string,
    query: ChangeProposalListQueryDto,
  ): Promise<ListResponse<ChangeProposalV2View>> {
    const manager = this.periods.manager;
    const period = await periodInScope(manager, context, periodId);
    const qb = scopedQuery(manager.getRepository(PeriodChangeProposal), 'cp', {
      context,
      unitProperty: 'unitId',
    }).andWhere('cp.periodId = :periodId', { periodId: period.id });
    const page = await keysetPage(qb, {
      alias: 'cp',
      property: 'createdAt',
      direction: 'DESC',
      cursor: query.cursor,
      limit: query.limit,
      focus: query.focus,
    });
    const after = await proposalAfterValues(manager, this.policies, page.items);
    return listResponse(
      page.items.map((p) => toProposalView(p, after.get(p.id) ?? null)),
      page.nextCursor,
      this.scope(context, period),
    );
  }

  /** SME R9: approved lines of the unit's earlier periods a reversal of this period may name. */
  async reversible(
    context: RequestContext,
    periodId: string,
    query: WorkflowListQueryDto,
  ): Promise<ListResponse<ReversibleLineV2View>> {
    const manager = this.periods.manager;
    const period = await periodInScope(manager, context, periodId);
    const engine = await this.policies.resolveEngine(
      manager,
      { tenantId: period.tenantId, unitId: period.unitId },
      period.utcStart,
    );
    const page = await reversibleLines(manager, {
      period,
      kinds: reversibleKindsOf(engine.tolerance),
      cursor: query.cursor,
      limit: query.limit,
    });
    return listResponse(
      page.items,
      page.nextCursor,
      this.scope(context, period),
    );
  }

  async proposal(
    context: RequestContext,
    proposalId: string,
  ): Promise<ChangeProposalV2View> {
    const found = await scopedQuery(
      this.periods.manager.getRepository(PeriodChangeProposal),
      'cp',
      { context, unitProperty: 'unitId' },
    )
      .andWhere('cp.id = :proposalId', { proposalId })
      .getOne();
    if (!found) throw notFound('Change proposal');
    const after = await proposalAfterValues(
      this.periods.manager,
      this.policies,
      [found],
    );
    return toProposalView(found, after.get(found.id) ?? null);
  }

  private async render(
    manager: EntityManager,
    period: ProductionPeriod,
    revision: AccountingRevision,
  ): Promise<ReconciliationV2View> {
    const state = await loadRevisionState(
      manager,
      period,
      revision,
      this.policies,
    );
    const published = await publishedRevision(manager, period.id);
    const open = published
      ? await manager.findOne(PeriodChangeProposal, {
          where: { approvedRevisionId: published.id, state: 'open' },
          select: { id: true },
        })
      : null;
    return toReconciliationView(state, {
      publishedRevision: published?.revision ?? null,
      openProposalId: open?.id ?? null,
      codingGate: await loadCodingGate(manager, state),
      bridgeReview: await bridgeReviewOf(manager, state),
      justification: await toleranceJustification(
        manager,
        period.tenantId,
        state.tolerance.body,
      ),
      monthClose: await monthCloseStateOf(manager, period),
      statement: await revisionStatement(manager, state),
      declaredTarget: await revisionDeclaredTarget(manager, period, state),
      // the open proposal restates the published revision only
      approvedValuation: await loadApprovedValuation(
        manager,
        revision,
        published?.id === revision.id ? (open?.id ?? null) : null,
      ),
      derivations: await loadCandidateDerivations(
        manager,
        period.tenantId,
        state.candidateLines,
        scaledSliceIds(state.totals),
      ),
      eventRca: await loadEventRca(
        manager,
        period.tenantId,
        rcaEventIdsOf(state),
      ),
    });
  }

  private async revisionOf(
    manager: EntityManager,
    period: ProductionPeriod,
    query: ReconciliationQueryDto,
  ): Promise<AccountingRevision> {
    let found: AccountingRevision | null;
    if (query.revision !== undefined) {
      found = await manager.findOneBy(AccountingRevision, {
        periodId: period.id,
        revision: query.revision,
      });
    } else if (query.view === 'approved') {
      found = await publishedRevision(manager, period.id);
    } else {
      found = await latestRevision(manager, period.id);
    }
    if (!found) throw notFound('Accounting revision');
    return found;
  }

  private scope(context: RequestContext, period: ProductionPeriod): ListScope {
    return { tenantId: requireTenantId(context), unitIds: [period.unitId] };
  }
}
