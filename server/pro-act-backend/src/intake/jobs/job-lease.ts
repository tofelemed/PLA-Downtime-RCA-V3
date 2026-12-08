import { EntityManager } from 'typeorm';
import { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import { IngestionJobTransition } from '../entities/ingestion-job-transition.entity';

/** A subscription's hold on its job (the MQTT subscriber host; the pull runner went with PI in P8 8.1a). */
export interface JobLease {
  jobId: string;
  tenantId: string;
  owner: string;
  leaseSeconds: number;
}

/** Scope mode of a subscription job, hosted by `MqttSubscriberHost` (plan 1.8). */
export const SUBSCRIBE_MODE = 'subscribe';

/** Appends an audit row of the job lifecycle. */
export async function recordTransition(
  manager: EntityManager,
  row: Omit<IngestionJobTransition, 'id' | 'createdAt' | 'job'>,
): Promise<void> {
  await manager.insert(
    IngestionJobTransition,
    row as unknown as QueryDeepPartialEntity<IngestionJobTransition>,
  );
}
