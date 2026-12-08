import { Logger } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { TriggerCandidate } from '../../domain/rca/rca-triggers';
import {
  staleProvisional,
  withdrawnDetail,
} from '../../domain/rca/trigger-withdrawal';
import { RcaTriggerEvaluation } from '../../rca/entities/rca-trigger-evaluation.entity';

const logger = new Logger('RcaTriggerWithdrawer');

/**
 * After an event's re-evaluation: its open provisional recommendations whose key this round no longer
 * produces (a revision closed it short, moved its start, re-classed it) are withdrawn — dismissed by the
 * system with the withdrawal reason, never by a person. A later firing of the same key reopens them
 * (`decideTrigger`). Rows of other events of the occurrence are not touched. Returns the withdrawn ids.
 */
export async function withdrawStale(
  manager: EntityManager,
  input: {
    tenantId: string;
    eventId: string;
    candidates: readonly TriggerCandidate[];
    now: Date;
  },
): Promise<string[]> {
  const repository = manager.getRepository(RcaTriggerEvaluation);
  const rows = await repository
    .createQueryBuilder('t')
    .setLock('pessimistic_write')
    .where(
      't.tenantId = :tenantId AND t.eventId = :eventId AND t.state = :state AND t.provisional = true',
      { tenantId: input.tenantId, eventId: input.eventId, state: 'open' },
    )
    .getMany();
  const ids = new Set(staleProvisional(rows, input.candidates));
  if (ids.size === 0) return [];
  await repository.save(
    rows
      .filter((row) => ids.has(row.id))
      .map((row) => ({
        ...row,
        state: 'dismissed' as const,
        resolvedBy: null,
        resolvedAt: input.now,
        detail: withdrawnDetail(row.detail),
      })),
  );
  logger.log(
    `RCA trigger withdrew ${ids.size} stale provisional firing(s) of event ${input.eventId}`,
  );
  return [...ids];
}
