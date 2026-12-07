import { HolderCache } from '../../../../../notifications/notification-rows';
import { RaisedAlert } from './feed-alert-rows';
import { recipientsOf } from './feed-monitor.service';

const alertOf = (change: Partial<RaisedAlert>): RaisedAlert => ({
  id: 'a1',
  kind: 'gateway_offline',
  dedupeKey: 'feed:gateway_offline:c1:gw01',
  unitCode: '',
  productionDate: null,
  shiftName: null,
  gatewayId: 'gw01',
  eventId: null,
  dueAt: new Date('2026-11-03T12:00:00Z'),
  ...change,
});

/** Who the feed monitor tells of an alert (I15; P3 fix wave: a gateway alert always reaches someone). */
describe('recipientsOf', () => {
  let load: jest.Mock<Promise<string[]>, [string, string | null]>;
  let holders: HolderCache;

  beforeEach(() => {
    load = jest.fn((role: string, unitId: string | null) =>
      Promise.resolve([`${role}@${unitId ?? 'plant'}`]),
    );
    holders = new HolderCache(load);
  });

  it('a gateway alert tells the integration admins of every PLA unit of the connection', async () => {
    const units = new Map([
      ['Extruder1', 'u1'],
      ['Extruder2', 'u2'],
    ]);
    await expect(recipientsOf(holders, alertOf({}), units)).resolves.toEqual([
      'integration_admin@u1',
      'integration_admin@u2',
    ]);
  });

  it('a gateway alert on a connection with no PLA units tells the plant integration admins', async () => {
    await expect(
      recipientsOf(holders, alertOf({}), new Map()),
    ).resolves.toEqual(['integration_admin@plant']);
    expect(load).toHaveBeenCalledWith('integration_admin', null);
  });

  it('a PLA alert tells the integration admins and production engineers of its unit only', async () => {
    const units = new Map([
      ['Extruder1', 'u1'],
      ['Extruder2', 'u2'],
    ]);
    await expect(
      recipientsOf(
        holders,
        alertOf({ kind: 'pla_missing', unitCode: 'Extruder2' }),
        units,
      ),
    ).resolves.toEqual(['integration_admin@u2', 'production_engineer@u2']);
  });

  it('a PLA alert of a unit the plant does not have tells nobody', async () => {
    await expect(
      recipientsOf(
        holders,
        alertOf({ kind: 'pla_missing', unitCode: 'Nope' }),
        new Map(),
      ),
    ).resolves.toEqual([]);
  });
});
