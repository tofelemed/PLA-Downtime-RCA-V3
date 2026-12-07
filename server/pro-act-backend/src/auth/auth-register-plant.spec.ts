import { BadRequestException } from '@nestjs/common';
import { rejectedFields } from '../../test/support/dto-validation';
import {
  RequestContext,
  runWithRequestContext,
} from '../common/context/request-context';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';

const ORG = '6f1c1b1e-8f43-4c1a-9d55-0d3c6b1f2a10';
const EXISTING = { id: 'plant-existing' };

const superAdmin: RequestContext = {
  userId: 'admin',
  tenantId: null,
  organizationId: null,
  legacyRole: 'SuperAdmin',
  roles: ['SuperAdmin'],
  scopes: [],
  isSuperAdmin: true,
  correlationId: 'c1',
};

function setup() {
  const tenantService = {
    findByCodeAndOrganization: jest.fn((code: string) =>
      Promise.resolve(code === 'hdpe-1' ? EXISTING : null),
    ),
    create: jest.fn(() => Promise.resolve({ id: 'plant-new' })),
  };
  const usersService = {
    findByEmail: jest.fn(() => Promise.resolve(null)),
    create: jest.fn((user: Record<string, unknown>) =>
      Promise.resolve({ id: 'user-new', ...user }),
    ),
  };
  const userScopes = { grantTenantScope: jest.fn(() => Promise.resolve()) };
  const service = new AuthService(
    usersService as never,
    {} as never,
    {} as never,
    tenantService as never,
    userScopes as never,
    {} as never,
    {} as never,
  );
  return { service, tenantService };
}

const person = {
  name: 'Leila',
  email: 'leila@hdpe-train.mpc',
  password: 'Sup3r-Secret-Pass!',
  role: 'Operator',
  organizationId: ORG,
};

function failureOf(work: Promise<unknown>): Promise<unknown> {
  return work.then(
    () => undefined,
    (error: unknown) => error,
  );
}

describe('registration into a new plant needs its week settings (Task 1.6, controller ruling 29 Nov)', () => {
  it('a new plant without weekStart and weekendDays is 400 PLANT_WEEK_SETTINGS_REQUIRED naming both', async () => {
    const { service, tenantService } = setup();
    const error = await failureOf(
      runWithRequestContext(superAdmin, () =>
        service.register({ ...person, tenantName: 'HDPE 2' }),
      ),
    );
    expect(error).toBeInstanceOf(BadRequestException);
    expect((error as BadRequestException).getResponse()).toMatchObject({
      code: 'PLANT_WEEK_SETTINGS_REQUIRED',
      details: { fields: ['weekStart', 'weekendDays'] },
    });
    expect(tenantService.create).not.toHaveBeenCalled();
  });

  it('a new plant with both stores them as given', async () => {
    const { service, tenantService } = setup();
    await runWithRequestContext(superAdmin, () =>
      service.register({
        ...person,
        tenantName: 'HDPE 2',
        weekStart: 'saturday',
        weekendDays: [4, 5],
      }),
    );
    expect(tenantService.create).toHaveBeenCalledWith(
      expect.objectContaining({ weekStart: 'saturday', weekendDays: [4, 5] }),
      superAdmin.userId,
    );
  });

  it('joining an existing plant needs neither', async () => {
    const { service, tenantService } = setup();
    const result = await runWithRequestContext(superAdmin, () =>
      service.register({ ...person, tenantName: 'HDPE 1' }),
    );
    expect(result).toMatchObject({ user: { tenantId: EXISTING.id } });
    expect(tenantService.create).not.toHaveBeenCalled();
  });

  it('the register body accepts both as optional, with the plant validators', async () => {
    expect(await rejectedFields(RegisterDto, person)).toEqual([]);
    expect(
      await rejectedFields(RegisterDto, {
        ...person,
        weekStart: 'saturday',
        weekendDays: [4, 5],
      }),
    ).toEqual([]);
    expect(
      await rejectedFields(RegisterDto, {
        ...person,
        weekStart: 'someday',
        weekendDays: [4, 4],
      }),
    ).toEqual(['weekStart', 'weekendDays']);
  });
});
