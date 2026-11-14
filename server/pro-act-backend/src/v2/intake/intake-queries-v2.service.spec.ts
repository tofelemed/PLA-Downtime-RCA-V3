import { Repository } from 'typeorm';
import { Clock } from '../../common/clock/clock';
import { RequestContext } from '../../common/context/request-context';
import { IngestionException } from '../../intake/entities/ingestion-exception.entity';
import { IngestionJobTransition } from '../../intake/entities/ingestion-job-transition.entity';
import { IngestionJob } from '../../intake/entities/ingestion-job.entity';
import { IntegrationConnection } from '../../intake/entities/integration-connection.entity';
import { ReplayRun } from '../../intake/entities/replay-run.entity';
import { keysetPage } from '../common/keyset-page';
import { IntakeQueriesV2Service } from './intake-queries-v2.service';

jest.mock('../common/keyset-page', () => ({ keysetPage: jest.fn() }));

const TENANT = '11111111-1111-4111-8111-111111111111';
const NOW = new Date('2026-10-28T16:00:00Z');
const LIVE_LEASE = new Date('2026-10-28T16:01:00Z');
const context = {
  tenantId: TENANT,
  isSuperAdmin: true,
  scopes: [],
} as unknown as RequestContext;

const connection = (id: string, sourceType: string): IntegrationConnection =>
  ({
    id,
    tenantId: TENANT,
    sourceType,
    displayName: id,
    endpointConfig: {},
    secretRef: null,
    capabilities: {},
    configVersion: 1,
    isActive: true,
    rowVersion: 1,
    createdAt: NOW,
    updatedAt: NOW,
  }) as unknown as IntegrationConnection;

const job = (
  connectionId: string,
  patch: Partial<IngestionJob>,
): IngestionJob =>
  ({
    id: `${connectionId}-job`,
    connectionId,
    state: 'running',
    leaseExpiry: LIVE_LEASE,
    health: { connected: true },
    scope: { mode: 'subscribe' },
    createdAt: NOW,
    ...patch,
  }) as IngestionJob;

/** A query builder stub: chained calls return itself; `getMany` resolves the jobs. */
function jobsRepository(jobs: IngestionJob[]) {
  const qb = {
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    getMany: jest.fn().mockResolvedValue(jobs),
  };
  const create = jest.fn().mockReturnValue(qb);
  const repository = { createQueryBuilder: create };
  return {
    repository: repository as unknown as Repository<IngestionJob>,
    qb,
    create,
  };
}

function serviceWith(
  connections: IntegrationConnection[],
  jobs: IngestionJob[],
) {
  const connectionQb = {
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
  };
  const connectionRepo = {
    createQueryBuilder: jest.fn().mockReturnValue(connectionQb),
  } as unknown as Repository<IntegrationConnection>;
  (keysetPage as jest.Mock).mockResolvedValue({
    items: connections,
    nextCursor: null,
  });
  const jobsRepo = jobsRepository(jobs);
  const clock: Clock = { now: () => NOW };
  const service = new IntakeQueriesV2Service(
    connectionRepo,
    jobsRepo.repository,
    {} as Repository<IngestionJobTransition>,
    {} as Repository<IngestionException>,
    {} as Repository<ReplayRun>,
    clock,
  );
  return { service, jobsRepo };
}

describe('IntakeQueriesV2Service.listConnections feed (page 56 B1)', () => {
  it('gives each MQTT connection its feed status and PI connections none', async () => {
    const connections = [
      connection('connected', 'mqtt'),
      connection('disconnected', 'mqtt'),
      connection('parked', 'mqtt'),
      connection('paused', 'mqtt'),
      connection('stopped', 'mqtt'),
      connection('no-job', 'mqtt'),
      connection('pi', 'pi_web_api'),
    ];
    const jobs = [
      job('connected', {}),
      job('disconnected', { health: { connected: false } }),
      job('parked', {
        health: { connected: true, parkedReason: 'duplicate_feed' },
      }),
      job('paused', { state: 'paused' }),
      job('stopped', { state: 'stopped' }),
    ];
    const { service } = serviceWith(connections, jobs);
    const page = await service.listConnections(context, {} as never);
    const feeds = Object.fromEntries(
      page.items.map((item) => [item.id, item.feed?.status ?? null]),
    );
    expect(feeds).toEqual({
      connected: 'connected',
      disconnected: 'disconnected',
      parked: 'parked',
      paused: 'paused',
      stopped: 'stopped',
      'no-job': 'no_job',
      pi: null,
    });
    expect(page.items[0].feed).toEqual({
      status: 'connected',
      label: 'Connected',
    });
  });

  it('reads the subscribe jobs of a page in one query, never one per row', async () => {
    const connections = [
      connection('a', 'mqtt'),
      connection('b', 'mqtt'),
      connection('c', 'mqtt'),
    ];
    const { service, jobsRepo } = serviceWith(connections, []);
    await service.listConnections(context, {} as never);
    expect(jobsRepo.create).toHaveBeenCalledTimes(1);
    expect(jobsRepo.qb.getMany).toHaveBeenCalledTimes(1);
    expect(jobsRepo.qb.andWhere).toHaveBeenCalledWith(
      'j.connectionId IN (:...ids)',
      { ids: ['a', 'b', 'c'] },
    );
  });

  it('reads no jobs when the page has no MQTT connection', async () => {
    const { service, jobsRepo } = serviceWith(
      [connection('pi', 'pi_web_api')],
      [],
    );
    const page = await service.listConnections(context, {} as never);
    expect(page.items[0].feed).toBeNull();
    expect(jobsRepo.create).not.toHaveBeenCalled();
  });
});
