import { rejectedFields } from '../../../../test/support/dto-validation';
import { RequestContext } from '../../../common/context/request-context';
import { Tenant } from '../../../tenant/tenant.entity';
import {
  CreatePlantV2Dto,
  PlantDisplaySettingsV2Dto,
} from './hierarchy-v2.dto';
import { HierarchyV2Service } from './hierarchy-v2.service';

const ORG = '6f1c1b1e-8f43-4c1a-9d55-0d3c6b1f2a10';
const plantBody = {
  code: 'HDPE-2',
  name: 'HDPE 2',
  organizationId: ORG,
  timezone: 'Asia/Tehran',
};

describe('plant week settings are chosen at creation (Task 1.6, A19)', () => {
  it('creating a plant without weekStart or weekendDays is refused naming both', async () => {
    expect(await rejectedFields(CreatePlantV2Dto, plantBody)).toEqual(
      expect.arrayContaining(['weekStart', 'weekendDays']),
    );
    expect(
      await rejectedFields(CreatePlantV2Dto, {
        ...plantBody,
        weekStart: 'saturday',
        weekendDays: [4, 5],
      }),
    ).toEqual([]);
    expect(
      await rejectedFields(CreatePlantV2Dto, {
        ...plantBody,
        weekStart: 'saturday',
        weekendDays: [],
      }),
    ).toEqual([]);
  });

  it('weekend days must be distinct ISO weekdays leaving a working day', async () => {
    const refused = (weekendDays: unknown) =>
      rejectedFields(PlantDisplaySettingsV2Dto, { weekendDays });
    expect(await refused([4, 4])).toContain('weekendDays');
    expect(await refused([1, 2, 3, 4, 5, 6, 7])).toContain('weekendDays');
    expect(await refused([0])).toContain('weekendDays');
    expect(await refused([8])).toContain('weekendDays');
    expect(await refused([4.5])).toContain('weekendDays');
    expect(await refused('4,5')).toContain('weekendDays');
    expect(await refused([4, 5])).toEqual([]);
    expect(await rejectedFields(PlantDisplaySettingsV2Dto, {})).toEqual([]);
  });

  it('the service stores weekStart and weekendDays as given, with no default', async () => {
    const created: Array<Partial<Tenant>> = [];
    const stored = {
      id: 'p-new',
      code: 'HDPE-2',
      name: 'HDPE 2',
      organizationId: ORG,
      weekStart: 'monday',
      weekendDays: [],
      rowVersion: 1,
    } as unknown as Tenant;
    const chain = {
      select: () => chain,
      addSelect: () => chain,
      where: () => chain,
      andWhere: () => chain,
      groupBy: () => chain,
      getRawMany: () => Promise.resolve([]),
      getOne: () => Promise.resolve(stored),
    };
    const repo = (count: number) => ({
      count: () => Promise.resolve(count),
      createQueryBuilder: () => chain,
    });
    const tenantService = {
      create: (data: Partial<Tenant>) => {
        created.push(data);
        return Promise.resolve(stored);
      },
    };
    const places = { organizationNames: () => Promise.resolve(new Map()) };
    const subject = new HierarchyV2Service(
      repo(1) as never,
      repo(0) as never,
      repo(0) as never,
      repo(0) as never,
      {} as never,
      tenantService as never,
      places as never,
    );
    const context = {
      userId: 'u1',
      tenantId: 'plant-current',
      organizationId: ORG,
      legacyRole: 'SuperAdmin',
      roles: [],
      scopes: [],
      isSuperAdmin: true,
      correlationId: 'c1',
    } as RequestContext;
    await subject.createPlant(context, {
      ...plantBody,
      weekStart: 'monday',
      weekendDays: [],
    });
    expect(created).toEqual([
      expect.objectContaining({ weekStart: 'monday', weekendDays: [] }),
    ]);
  });
});
