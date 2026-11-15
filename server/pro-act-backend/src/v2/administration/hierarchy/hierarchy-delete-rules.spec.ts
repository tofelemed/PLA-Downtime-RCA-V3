import { RequestContext } from '../../../common/context/request-context';
import {
  countsBy,
  DELETE_BLOCKED,
  organizationDeleteFlags,
  plantDeleteFlags,
} from './hierarchy-delete-rules';

const PLANT = 'plant-1';
const OTHER = 'plant-2';

function context(isSuperAdmin: boolean): RequestContext {
  return {
    userId: 'u1',
    tenantId: PLANT,
    organizationId: 'org-1',
    legacyRole: isSuperAdmin ? 'SuperAdmin' : 'TenantAdmin',
    roles: [],
    scopes: [],
    isSuperAdmin,
    correlationId: 'c1',
  };
}

describe('hierarchy delete rules (UI review 44.1)', () => {
  it('an organization with a plant cannot be deleted, and says why', () => {
    expect(organizationDeleteFlags(true, 1)).toEqual({
      canDelete: false,
      deleteBlockedReason: 'Has plants.',
    });
    expect(organizationDeleteFlags(true, 0)).toEqual({
      canDelete: true,
      deleteBlockedReason: null,
    });
  });

  it('a plant with units or users cannot be deleted, and says why', () => {
    const admin = context(true);
    expect(plantDeleteFlags(admin, OTHER, { units: 2, users: 0 })).toEqual({
      canDelete: false,
      deleteBlockedReason: DELETE_BLOCKED.plantInUse,
    });
    expect(plantDeleteFlags(admin, OTHER, { units: 0, users: 3 })).toEqual({
      canDelete: false,
      deleteBlockedReason: 'Has units or users.',
    });
    expect(plantDeleteFlags(admin, OTHER, { units: 0, users: 0 })).toEqual({
      canDelete: true,
      deleteBlockedReason: null,
    });
  });

  it('the plant the caller works in cannot be deleted (the server refuses it too)', () => {
    expect(
      plantDeleteFlags(context(true), PLANT, { units: 0, users: 0 }),
    ).toEqual({
      canDelete: false,
      deleteBlockedReason: DELETE_BLOCKED.plantSelected,
    });
  });

  it('other roles may delete nothing and get no reason (they see no delete at all)', () => {
    expect(organizationDeleteFlags(false, 0)).toEqual({
      canDelete: false,
      deleteBlockedReason: null,
    });
    expect(
      plantDeleteFlags(context(false), OTHER, { units: 0, users: 0 }),
    ).toEqual({ canDelete: false, deleteBlockedReason: null });
  });

  it('counts rows per key in one grouped query, and none for no keys', async () => {
    const calls: string[] = [];
    const chain = {
      select: (sql: string) => (calls.push(`select ${sql}`), chain),
      addSelect: (sql: string) => (calls.push(`addSelect ${sql}`), chain),
      where: (sql: string) => (calls.push(`where ${sql}`), chain),
      groupBy: (sql: string) => (calls.push(`groupBy ${sql}`), chain),
      getRawMany: () => Promise.resolve([{ key: 'o1', count: '2' }]),
    };
    const repository = { createQueryBuilder: jest.fn(() => chain) };
    const counts = await countsBy(repository as never, 'organizationId', [
      'o1',
      'o2',
    ]);
    expect(counts.get('o1')).toBe(2);
    expect(counts.get('o2')).toBeUndefined();
    expect(repository.createQueryBuilder).toHaveBeenCalledTimes(1);
    expect(calls).toContain('groupBy r.organizationId');
    expect(await countsBy(repository as never, 'organizationId', [])).toEqual(
      new Map(),
    );
    expect(repository.createQueryBuilder).toHaveBeenCalledTimes(1);
  });
});
