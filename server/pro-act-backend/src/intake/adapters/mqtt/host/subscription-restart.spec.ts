import { EntityManager } from 'typeorm';
import { gatewayConnection } from '../../../../../test/fixtures/mqtt/gateway';
import { parseMqttConfig } from '../mqtt-config';
import { exampleMqttConfig } from '../mqtt-config.example';
import { restartReasonOf, RunningBinding } from './subscription-restart';

const TENANT = 'tenant-1';

let query: jest.Mock;

/** A manager whose `tenants.timezone` read returns `zone` (its `query` mock kept in `query`). */
function managerWith(zone: string | null): EntityManager {
  query = jest.fn().mockResolvedValue([{ timezone: zone }]);
  return { query } as unknown as EntityManager;
}

const gateway = (plantTimeZone: string | null): RunningBinding => ({
  configVersion: 3,
  config: gatewayConnection().config,
  plantTimeZone,
});

/** Carried review item: a plant time zone change reaches a running gateway session (it restarts). */
describe('restartReasonOf', () => {
  it('a new configuration version restarts without reading the zone', async () => {
    const manager = managerWith('Asia/Tehran');
    await expect(
      restartReasonOf(manager, TENANT, gateway('Asia/Tehran'), 4),
    ).resolves.toBe('Configuration version 3 → 4');
    expect(query).not.toHaveBeenCalled();
  });

  it('the same version and zone keeps the session', async () => {
    await expect(
      restartReasonOf(
        managerWith('Asia/Tehran'),
        TENANT,
        gateway('Asia/Tehran'),
        3,
      ),
    ).resolves.toBeNull();
  });

  it('a changed plant zone restarts a gateway session', async () => {
    await expect(
      restartReasonOf(
        managerWith('Asia/Dubai'),
        TENANT,
        gateway('Asia/Tehran'),
        3,
      ),
    ).resolves.toBe('Plant time zone Asia/Tehran → Asia/Dubai');
  });

  it('a removed plant zone restarts too (the start then waits for a zone)', async () => {
    await expect(
      restartReasonOf(managerWith(null), TENANT, gateway('Asia/Tehran'), 3),
    ).resolves.toBe('Plant time zone Asia/Tehran → none');
  });

  it('a legacy profile ignores the zone and never reads it', async () => {
    const manager = managerWith('Asia/Dubai');
    const legacy: RunningBinding = {
      configVersion: 3,
      config: parseMqttConfig(exampleMqttConfig()),
      plantTimeZone: null,
    };
    await expect(restartReasonOf(manager, TENANT, legacy, 3)).resolves.toBe(
      null,
    );
    expect(query).not.toHaveBeenCalled();
  });
});
