import {
  ConflictException,
  ForbiddenException,
  HttpException,
  UnprocessableEntityException,
} from '@nestjs/common';

export type RateImportDecision = 'approve' | 'return';

export interface RateImportDecisionInput {
  job: { state: string; importedBy: string | null };
  actor: { userId: string | null; isSuperAdmin: boolean };
  decision: RateImportDecision;
  /** the return's reason; required to return */
  reason?: string | null;
}

/**
 * Who may decide a rate import (owner D24, page 53 Ask 53.2, "Second person for both"): only an import waiting for
 * approval is decided (409 `INVALID_TRANSITION` otherwise); another manager approver decides it, never the importer
 * (403 `SEPARATION_OF_DUTIES`), except an authenticated SuperAdmin (owner decision 2026-10-16); returning it needs a
 * reason (422 `REASON_REQUIRED`). Null when the decision may go ahead.
 */
export function rateImportDecisionRefusal(
  input: RateImportDecisionInput,
): HttpException | null {
  const { job, actor, decision } = input;
  if (job.state !== 'awaiting_approval') {
    return new ConflictException({
      code: 'INVALID_TRANSITION',
      message: `a rate import in state ${job.state} cannot be ${decision === 'approve' ? 'approved' : 'returned'}`,
    });
  }
  const isImporter = Boolean(job.importedBy) && job.importedBy === actor.userId;
  if (isImporter && !(actor.isSuperAdmin && actor.userId)) {
    return new ForbiddenException({
      code: 'SEPARATION_OF_DUTIES',
      message:
        'rate imports are approved or returned by a manager approver other than the importer',
    });
  }
  if (decision === 'return' && !input.reason?.trim()) {
    return new UnprocessableEntityException({
      code: 'REASON_REQUIRED',
      message: 'returning a rate import needs a reason',
    });
  }
  return null;
}
