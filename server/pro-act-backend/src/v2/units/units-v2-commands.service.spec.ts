import { EntityManager } from 'typeorm';
import { RequestContext } from '../../common/context/request-context';
import { retireUnitFuture } from '../../periods/retired-units';
import { UnitsV2CommandsService } from './units-v2-commands.service';
import { UnitsV2Service } from './units-v2.service';

jest.mock('../../periods/retired-units', () => ({
  retireUnitFuture: jest.fn(() => Promise.resolve({})),
}));

const NOW = new Date('2026-12-08T08:00:00Z');
const CONTEXT: RequestContext = {
  userId: 'admin',
  tenantId: 't1',
  organizationId: 'o1',
  legacyRole: null,
  roles: ['TenantAdmin'],
  scopes: [],
  isSuperAdmin: true,
  correlationId: 'c1',
};

/** The unit read before the lock is active; `lockedRetiredAt` is what the row holds once the lock is granted. */
function harness(lockedRetiredAt: Date | null) {
  const calls: string[] = [];
  const update = jest.fn(() => Promise.resolve());
  const tx = {
    query: jest.fn((sql: string) => {
      if (sql.includes('FOR UPDATE')) {
        calls.push('lock');
        return Promise.resolve([{ retired_at: lockedRetiredAt }]);
      }
      return Promise.resolve([{ count: 0 }]);
    }),
    getRepository: () => ({ update }),
  } as unknown as EntityManager;
  const manager = {
    transaction: <T>(work: (m: EntityManager) => Promise<T>) => work(tx),
  } as unknown as EntityManager;
  const reads = {
    find: jest.fn(() => {
      calls.push('read');
      return Promise.resolve({ id: 'u1', retiredAt: null });
    }),
    view: jest.fn(() => Promise.resolve({ id: 'u1' })),
  } as unknown as UnitsV2Service;
  const clock = { now: () => NOW };
  return {
    service: new UnitsV2CommandsService(manager, reads, clock),
    update,
    calls,
  };
}

describe('UnitsV2CommandsService.retire (P7 review M8)', () => {
  beforeEach(() => jest.mocked(retireUnitFuture).mockClear());

  it('re-reads retired_at under the row lock: a retire that waited for a concurrent one is 409 and changes nothing', async () => {
    const { service, update } = harness(new Date('2026-12-08T07:59:00Z'));
    await expect(service.retire(CONTEXT, 'u1')).rejects.toMatchObject({
      response: { code: 'MASTER_DATA_RETIRED' },
    });
    expect(retireUnitFuture).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });

  it('retires an active unit at the clock instant, after the row lock', async () => {
    const { service, update, calls } = harness(null);
    await service.retire(CONTEXT, 'u1');
    expect(calls).toEqual(['read', 'lock']);
    expect(retireUnitFuture).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ unitId: 'u1', at: NOW }),
    );
    expect(update).toHaveBeenCalledWith('u1', { retiredAt: NOW });
  });
});
