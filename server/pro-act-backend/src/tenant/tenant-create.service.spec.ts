import { Repository } from 'typeorm';
import { RealtimeGateway } from '../realtime.gateway';
import { Tenant } from './tenant.entity';
import { TenantService } from './tenant.service';

// the plant-creation transaction also provisions the plant (site, plant-rule drafts): not under test here
jest.mock('./plant-provisioning', () => ({
  provisionPlant: jest.fn(() => Promise.resolve()),
}));

function setup() {
  const save = jest.fn((row: Tenant) => Promise.resolve(row));
  const manager = { getRepository: () => ({ save }) };
  const repository = {
    create: jest.fn((row: Partial<Tenant>) => row),
    manager: {
      transaction: (work: (m: typeof manager) => Promise<Tenant>) =>
        work(manager),
    },
  };
  const service = new TenantService(
    repository as unknown as Repository<Tenant>,
    { broadcastEntityEvent: jest.fn() } as unknown as RealtimeGateway,
    {} as never,
  );
  return { service, save };
}

describe('TenantService.create', () => {
  it('stores the weekend days sorted, as display settings do (1.9 review fix)', async () => {
    const { service, save } = setup();
    await service.create(
      {
        code: 'P1',
        name: 'P1',
        weekStart: 'saturday',
        weekendDays: [5, 4],
      },
      null,
    );
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({ weekendDays: [4, 5], weekStart: 'saturday' }),
    );
  });
});
