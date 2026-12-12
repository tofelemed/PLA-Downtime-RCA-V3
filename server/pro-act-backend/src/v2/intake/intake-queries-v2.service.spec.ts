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

interface StoredRow {
  connectionId: string;
  receivedAt: Date | null;
}

interface ArrivalRow {
  connectionId: string;
  messageType: string;
  receivedAt: Date;
  count: string;
}

const isArrivalsSql = (sql: string) => sql.includes('"gateway_feed_arrivals"');

/**
 * A query builder stub: chained calls return itself; `getMany` resolves the jobs. `manager.query` resolves the
 * newest stored delivery of each connection (UI review 56.5), or the last message per type for the arrivals query.
 */
function jobsRepository(
  jobs: IngestionJob[],
  stored: StoredRow[] = [],
  arrivals: ArrivalRow[] = [],
) {
  const qb = {
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    getMany: jest.fn().mockResolvedValue(jobs),
  };
  const create = jest.fn().mockReturnValue(qb);
  const query = jest.fn((sql: string) =>
    Promise.resolve(isArrivalsSql(sql) ? arrivals : stored),
  );
  const repository = { createQueryBuilder: create, manager: { query } };
  return {
    repository: repository as unknown as Repository<IngestionJob>,
    qb,
    create,
    query,
  };
}

function serviceWith(
  connections: IntegrationConnection[],
  jobs: IngestionJob[],
  stored: StoredRow[] = [],
  arrivals: ArrivalRow[] = [],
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
  const jobsRepo = jobsRepository(jobs, stored, arrivals);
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
      since: null,
    });
  });

  it('gives each feed the time of its last message from the stored deliveries, one query per page (UI review 56.5)', async () => {
    const connections = [
      connection('a', 'mqtt'),
      connection('b', 'mqtt'),
      connection('pi', 'pi_web_api'),
    ];
    const jobs = [job('a', { health: { connected: false } })];
    const stored = [
      { connectionId: 'a', receivedAt: new Date('2026-10-11T07:07:29Z') },
      { connectionId: 'b', receivedAt: null },
    ];
    const { service, jobsRepo } = serviceWith(connections, jobs, stored);
    const page = await service.listConnections(context, {} as never);
    const since = Object.fromEntries(
      page.items.map((item) => [item.id, item.feed?.since ?? null]),
    );
    expect(since).toEqual({ a: '2026-10-11T07:07:29.000Z', b: null, pi: null });
    const storedCalls = jobsRepo.query.mock.calls.filter(
      ([sql]) => !isArrivalsSql(sql),
    );
    expect(storedCalls).toHaveLength(1);
    const [sql, params] = storedCalls[0] as unknown as [string, unknown[]];
    expect(sql).toMatch(/FROM "raw_observations"/);
    expect(sql).toMatch(/"replay_run_id" IS NULL/);
    expect(params).toEqual([TENANT, ['a', 'b']]);
  });

  it('role check #9: one connection gets the same feed and last message as its list row', async () => {
    const stored = [
      { connectionId: 'a', receivedAt: new Date('2026-11-15T00:00:00Z') },
    ];
    const { service } = serviceWith([], [job('a', {})], stored);
    const feed = await service.connectionFeed(context, connection('a', 'mqtt'));
    expect(feed?.since).toBe('2026-11-15T00:00:00.000Z');
    expect(
      await service.connectionFeed(context, connection('pi', 'pi_web_api')),
    ).toBeNull();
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
    expect(jobsRepo.query).not.toHaveBeenCalled();
  });
});

describe('IntakeQueriesV2Service last message per type (MQTT simplification T1)', () => {
  const arrivals: ArrivalRow[] = [
    {
      connectionId: 'a',
      messageType: 'downtime_stop',
      receivedAt: new Date('2026-12-11T08:00:00Z'),
      count: '12',
    },
    {
      connectionId: 'a',
      messageType: 'pla_declared',
      receivedAt: new Date('2026-12-11T14:42:11Z'),
      count: '4',
    },
  ];

  it('gives each MQTT connection of a page its last message per type in one query; others get an empty list', async () => {
    const connections = [
      connection('a', 'mqtt'),
      connection('b', 'mqtt'),
      connection('pi', 'pi_web_api'),
    ];
    const { service, jobsRepo } = serviceWith(connections, [], [], arrivals);
    const page = await service.listConnections(context, {} as never);
    const byId = Object.fromEntries(
      page.items.map((item) => [item.id, item.lastMessages]),
    );
    expect(byId).toEqual({
      a: [
        {
          messageType: 'downtime_stop',
          receivedAt: '2026-12-11T08:00:00.000Z',
          count: 12,
        },
        {
          messageType: 'pla_declared',
          receivedAt: '2026-12-11T14:42:11.000Z',
          count: 4,
        },
      ],
      b: [],
      pi: [],
    });
    const calls = jobsRepo.query.mock.calls.filter(([sql]) =>
      isArrivalsSql(sql),
    );
    expect(calls).toHaveLength(1);
    const [sql, params] = calls[0] as unknown as [string, unknown[]];
    expect(sql).toMatch(/GROUP BY "connection_id", "message_type"/);
    expect(params).toEqual([
      TENANT,
      ['a', 'b'],
      ['pla_declared', 'downtime_stop', 'measurement'],
    ]);
  });

  it('one connection gets the same last messages as its list row; a PI connection none, without a query', async () => {
    const { service, jobsRepo } = serviceWith([], [], [], arrivals);
    const messages = await service.connectionLastMessages(
      context,
      connection('a', 'mqtt'),
    );
    expect(messages.map((m) => m.messageType)).toEqual([
      'downtime_stop',
      'pla_declared',
    ]);
    jobsRepo.query.mockClear();
    expect(
      await service.connectionLastMessages(
        context,
        connection('pi', 'pi_web_api'),
      ),
    ).toEqual([]);
    expect(jobsRepo.query).not.toHaveBeenCalled();
  });
});
