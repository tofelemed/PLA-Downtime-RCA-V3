import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import {
  RequestContext,
  requireTenantId,
} from '../common/context/request-context';
import { RateImport } from './entities/rate-import.entity';
import { notFound } from './profile-errors';
import { applyChecked, checkImport, failedCounts } from './rate-import-apply';
import { rateImportDecisionRefusal } from './rate-import-decision-rules';

/**
 * The second person of a rate import (owner D24, page 53 Ask 53.2): another manager approver approves or returns
 * the whole validated import. Approval checks the document again (a later revision or a new approved rate may have
 * appeared since the worker checked it), then retires the earlier revision's rows and inserts the new rows as
 * approved versions in its name, in one transaction; a document that no longer passes is failed with its report.
 * A return stores the reason and nothing else. The global audit interceptor logs both requests.
 */
@Injectable()
export class RateImportDecisionsService {
  constructor(
    @InjectRepository(RateImport)
    private readonly imports: Repository<RateImport>,
  ) {}

  async approve(context: RequestContext, id: string): Promise<RateImport> {
    return this.imports.manager.transaction(async (manager) => {
      const job = await this.lockDecidable(manager, context, id, {
        decision: 'approve',
      });
      const checked = await checkImport(manager, job);
      if (checked.errors.length > 0) {
        Object.assign(job, {
          state: 'failed',
          counts: failedCounts(checked.total, checked.errors),
          report: checked.errors,
        });
      } else {
        job.counts = await applyChecked(manager, job, checked, context.userId);
        job.state = 'completed';
      }
      return manager.save(decided(job, context));
    });
  }

  async return(
    context: RequestContext,
    id: string,
    reason: string,
  ): Promise<RateImport> {
    return this.imports.manager.transaction(async (manager) => {
      const job = await this.lockDecidable(manager, context, id, {
        decision: 'return',
        reason,
      });
      job.state = 'returned';
      job.returnReason = reason.trim();
      return manager.save(decided(job, context));
    });
  }

  /** The tenant's import, locked; refused unless the caller may take this decision on it. */
  private async lockDecidable(
    manager: EntityManager,
    context: RequestContext,
    id: string,
    ask: { decision: 'approve' | 'return'; reason?: string },
  ): Promise<RateImport> {
    const job = await manager
      .createQueryBuilder(RateImport, 'i')
      .setLock('pessimistic_write')
      .where('i.id = :id AND i.tenantId = :tenantId', {
        id,
        tenantId: requireTenantId(context),
      })
      .getOne();
    if (!job) throw notFound('Rate import');
    const refusal = rateImportDecisionRefusal({ job, actor: context, ...ask });
    if (refusal) throw refusal;
    return job;
  }
}

function decided(job: RateImport, context: RequestContext): RateImport {
  job.decidedBy = context.userId;
  job.decidedAt = new Date();
  job.updatedBy = context.userId;
  return job;
}
