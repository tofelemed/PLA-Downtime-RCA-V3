import { RequestContext } from '../../../common/context/request-context';
import { Tenant } from '../../../tenant/tenant.entity';
import { HierarchyV2Service } from './hierarchy-v2.service';

const CURRENT = 'plant-current';
const BUSY = 'plant-busy';
const EMPTY = 'plant-empty';

function context(isSuperAdmin: boolean): RequestContext {
  return {
    userId: 'u1',
    tenantId: CURRENT,
    organizationId: 'org-1',
    legacyRole: isSuperAdmin ? 'SuperAdmin' : 'TenantAdmin',
    roles: [],
    scopes: [{ tenantId: CURRENT } as never],
    isSuperAdmin,
    correlationId: 'c1',
  };
}

/** A repository whose grouped count query returns `rows` and whose plant query returns `plant`. */
function repository(
  rows: Array<{ key: string; count: string }>,
  plant?: Tenant,
) {
  const chain = {
    select: () => chain,
    addSelect: () => chain,
    where: () => chain,
    andWhere: () => chain,
    groupBy: () => chain,
    getRawMany: () => Promise.resolve(rows),
    getOne: () => Promise.resolve(plant ?? null),
  };
  return { createQueryBuilder: jest.fn(() => chain) };
}

function plant(id: string): Tenant {
  return {
    id,
    code: id,
    name: id,
    organizationId: 'org-1',
    rowVersion: 1,
  } as Tenant;
}

function service(options: {
  plantsPerOrganization?: Array<{ key: string; count: string }>;
  unitsPerPlant?: Array<{ key: string; count: string }>;
  usersPerPlant?: Array<{ key: string; count: string }>;
  plant?: Tenant;
}) {
  const plants = repository(options.plantsPerOrganization ?? [], options.plant);
  const units = repository(options.unitsPerPlant ?? []);
  const users = repository(options.usersPerPlant ?? []);
  const places = {
    organizationNames: () => Promise.resolve(new Map([['org-1', 'Org One']])),
  };
  const subject = new HierarchyV2Service(
    {} as never,
    plants as never,
    units as never,
    users as never,
    {} as never,
    {} as never,
    places as never,
  );
  return { subject, plants, units, users };
}

describe('HierarchyV2Service delete flags (UI review 44.1)', () => {
  it('an organization with a plant gives canDelete false with its reason; an empty one may be deleted', async () => {
    const { subject } = service({
      plantsPerOrganization: [{ key: 'o1', count: '1' }],
    });
    const flags = await subject.organizationDeletes(context(true), [
      'o1',
      'o2',
    ]);
    expect(flags.get('o1')).toEqual({
      canDelete: false,
      deleteBlockedReason: 'Has plants.',
    });
    expect(flags.get('o2')).toEqual({
      canDelete: true,
      deleteBlockedReason: null,
    });
  });

  it('counts nothing for a role that may not delete', async () => {
    const { subject, plants } = service({
      plantsPerOrganization: [{ key: 'o1', count: '1' }],
    });
    const flags = await subject.organizationDeletes(context(false), ['o1']);
    expect(flags.get('o1')).toEqual({
      canDelete: false,
      deleteBlockedReason: null,
    });
    expect(plants.createQueryBuilder).not.toHaveBeenCalled();
  });

  it('a plant with units gives canDelete false with its reason', async () => {
    const { subject } = service({
      unitsPerPlant: [{ key: BUSY, count: '2' }],
      plant: plant(BUSY),
    });
    const view = await subject.getPlant(context(true), BUSY);
    expect(view).toMatchObject({
      canDelete: false,
      deleteBlockedReason: 'Has units or users.',
    });
  });

  it('a plant with users only gives the same reason; an empty plant may be deleted', async () => {
    const busy = service({
      usersPerPlant: [{ key: BUSY, count: '1' }],
      plant: plant(BUSY),
    });
    expect(await busy.subject.getPlant(context(true), BUSY)).toMatchObject({
      canDelete: false,
      deleteBlockedReason: 'Has units or users.',
    });
    const empty = service({ plant: plant(EMPTY) });
    expect(await empty.subject.getPlant(context(true), EMPTY)).toMatchObject({
      canDelete: true,
      deleteBlockedReason: null,
    });
  });

  it('the plant selected in the header cannot be deleted, as the delete refuses it', async () => {
    const { subject } = service({ plant: plant(CURRENT) });
    expect(await subject.getPlant(context(true), CURRENT)).toMatchObject({
      canDelete: false,
      deleteBlockedReason: 'Selected in the header.',
    });
  });
});
