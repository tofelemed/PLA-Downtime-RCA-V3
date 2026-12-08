import { Logger } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { TriggerCandidate } from '../../domain/rca/rca-triggers';
import {
  retractedOpen,
  staleProvisional,
  WithdrawableEvaluation,
  WithdrawalKind,
  withdrawnDetail,
} from '../../domain/rca/trigger-withdrawal';
import { RcaTriggerEvaluation } from '../../rca/entities/rca-trigger-evaluation.entity';

const logger = new Logger('RcaTriggerWithdrawer');

interface EventInput {
  tenantId: string;
  eventId: string;
  now: Date;
}

/**
 * Locks the event's open evaluations, withdraws those `select` picks — dismissed by the system with the
 * mark and reason of `kind`, never by a person — and returns their ids. Rows of other events of the
 * occurrence are not touched.
 */
async function withdraw(
  manager: EntityManager,
  input: EventInput & { kind: WithdrawalKind },
  select: (rows: readonly WithdrawableEvaluation[]) => string[],
): Promise<string[]> {
  const repository = manager.getRepository(RcaTriggerEvaluation);
  const rows = await repository
    .createQueryBuilder('t')
    .setLock('pessimistic_write')
    .where(
      't.tenantId = :tenantId AND t.eventId = :eventId AND t.state = :state',
      { tenantId: input.tenantId, eventId: input.eventId, state: 'open' },
    )
    .getMany();
  const ids = new Set(select(rows));
  if (ids.size === 0) return [];
  await repository.save(
    rows
      .filter((row) => ids.has(row.id))
      .map((row) => ({
        ...row,
        state: 'dismissed' as const,
        resolvedBy: null,
        resolvedAt: input.now,
        detail: withdrawnDetail(row.detail, input.kind),
      })),
  );
  logger.log(
    `RCA trigger withdrew ${ids.size} recommendation(s) of event ${input.eventId} (${input.kind})`,
  );
  return [...ids];
}

/**
 * After an event's re-evaluation: its open provisional recommendations whose key this round no longer
 * produces (a revision closed it short, moved its start, re-classed it) are withdrawn. A later firing of
 * the same key reopens them (`decideTrigger`).
 */
export function withdrawStale(
  manager: EntityManager,
  input: EventInput & { candidates: readonly TriggerCandidate[] },
): Promise<string[]> {
  return withdraw(manager, { ...input, kind: 'reevaluation' }, (rows) =>
    staleProvisional(rows, input.candidates),
  );
}

/** A retracted event's open recommendations (provisional or confirmed) are withdrawn. */
export function withdrawRetracted(
  manager: EntityManager,
  input: EventInput,
): Promise<string[]> {
  return withdraw(manager, { ...input, kind: 'retraction' }, retractedOpen);
}
