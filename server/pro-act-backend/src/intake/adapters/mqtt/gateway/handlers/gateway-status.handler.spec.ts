import { Repository } from 'typeorm';
import {
  contractSample,
  gatewayPacket,
  TOPIC,
} from '../../../../../../test/fixtures/mqtt/gateway';
import {
  NormalizationHandlerRegistry,
  NormalizationInput,
} from '../../../../normalization/normalization-handler';
import { GatewayStatus } from '../entities/gateway-status.entity';
import { gatewayDecoder } from '../gateway.decoder';
import { GatewayStatusHandler } from './gateway-status.handler';

function inputOf(n: number, receivedAt: string): NormalizationInput {
  const decoded = gatewayDecoder.decode(
    gatewayPacket(TOPIC.status, contractSample(n), receivedAt),
  );
  if (!decoded.ok) throw new Error(decoded.detail);
  return {
    envelope: decoded.envelope,
    raw: {},
    canonicalEventId: null,
  } as unknown as NormalizationInput;
}

/** The upserts of `gateway_status` keep the health truthful (P3 3.7 ruling): ordering guards in the SQL. */
describe('GatewayStatusHandler ordering guards', () => {
  let query: jest.Mock;
  let handler: GatewayStatusHandler;

  beforeEach(() => {
    query = jest.fn().mockResolvedValue([]);
    handler = new GatewayStatusHandler(new NormalizationHandlerRegistry(), {
      query,
    } as unknown as Repository<GatewayStatus>);
  });

  it('a heartbeat older than the stored one never overwrites the row, of the same boot or another (across boots)', async () => {
    const result = await handler.handle(inputOf(10, '2026-11-03T12:06:01Z'));
    expect(result).toMatchObject({ outcome: 'gateway_online' });
    const [sql, params] = query.mock.calls[0] as [string, unknown[]];
    expect(sql).toContain(`WHERE EXCLUDED."published_at" >= s."published_at"`);
    expect(sql).not.toContain('s."boot_id" = EXCLUDED."boot_id" AND');
    expect(params.slice(2, 5)).toEqual([
      'mrn-hdpe-pi2mqtt-gw01',
      '20261101T043512Z',
      new Date('2026-11-03T12:06:00Z'),
    ]);
  });

  it('a Last Will keeps the first offline_since of the boot and never applies for an older boot', async () => {
    const result = await handler.handle(inputOf(11, '2026-11-03T12:10:00Z'));
    expect(result).toMatchObject({ outcome: 'gateway_offline' });
    const [sql, params] = query.mock.calls[0] as [string, unknown[]];
    expect(sql).toContain(
      `"offline_since" = CASE WHEN s."state" = 'OFFLINE' AND s."boot_id" = EXCLUDED."boot_id"`,
    );
    expect(sql).toContain(
      'THEN s."offline_since" ELSE EXCLUDED."offline_since" END',
    );
    expect(sql).toContain(
      `WHERE NOT (s."boot_id" <> EXCLUDED."boot_id" AND EXCLUDED."published_at" < s."published_at")`,
    );
    expect(sql).not.toContain('"received_at" = EXCLUDED');
    expect(params[5]).toEqual(new Date('2026-11-03T12:10:00Z'));
  });
});
