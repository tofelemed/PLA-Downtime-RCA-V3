import {
  exampleMqttConfig,
  HDPE_GATEWAY_PROFILE,
} from '../../../../test/fixtures/mqtt/gateway';
import { AdapterError } from '../adapter-error';
import { assertNoDuplicateFeed, findDuplicateFeed } from './duplicate-feed';

const peer = (
  id: string,
  mqtt: Record<string, unknown>,
  topicPrefix?: string,
): {
  id: string;
  displayName: string;
  endpointConfig: Record<string, unknown>;
} => ({
  id,
  displayName: `Feed ${id}`,
  endpointConfig: exampleMqttConfig({
    mqtt,
    payloadProfile: topicPrefix ? { topicPrefix } : {},
  }),
});

/** Another gateway on the same broker: its topics derive from a prefix of its own. */
const OTHER_PREFIX = 'proact/marun/ldpe';

describe('duplicate-feed guard (design §3, CHG-062)', () => {
  const candidate = (
    mqtt: Record<string, unknown>,
    connectionId: string | null = null,
    topicPrefix?: string,
  ) => ({
    endpointConfig: exampleMqttConfig({
      mqtt,
      payloadProfile: topicPrefix ? { topicPrefix } : {},
    }),
    connectionId,
  });

  it('flags the same normalised endpoint with the same prefix, whatever topics the stored configs hold (T3)', () => {
    const peers = [peer('p1', { topics: ['proact/marun/#'] })];
    expect(
      findDuplicateFeed(
        candidate({ brokerUrl: 'mqtts://BROKER.plant.local' }),
        peers,
      ),
    ).toMatchObject({
      peerId: 'p1',
      reason: 'overlapping_topics',
      detail: 'proact/marun/hdpe/pla overlaps proact/marun/hdpe/pla',
    });
  });

  it('two gateways on one broker with different prefixes do not collide, even if their stored topics overlap', () => {
    expect(
      findDuplicateFeed(
        candidate({ topics: ['proact/#'] }, null, OTHER_PREFIX),
        [peer('p1', { topics: ['proact/#'] })],
      ),
    ).toBeNull();
  });

  it('ignores other endpoints, disjoint filters, itself and peers without a parsable broker', () => {
    expect(
      findDuplicateFeed(
        candidate({ brokerUrl: 'mqtts://broker.plant.local:8884' }),
        [peer('p1', {})],
      ),
    ).toBeNull();
    expect(
      findDuplicateFeed(candidate({ brokerUrl: 'mqtt://broker.plant.local' }), [
        peer('p1', {}),
      ]),
    ).toBeNull();
    expect(
      findDuplicateFeed(candidate({}, null, OTHER_PREFIX), [peer('p1', {})]),
    ).toBeNull();
    expect(findDuplicateFeed(candidate({}, 'p1'), [peer('p1', {})])).toBeNull();
    expect(
      findDuplicateFeed(candidate({}), [peer('p1', { brokerUrl: 'garbage' })]),
    ).toBeNull();
    expect(
      findDuplicateFeed(candidate({}), [
        {
          id: 'p2',
          displayName: 'legacy',
          endpointConfig: { brokerUrl: 'mqtt://x' },
        },
      ]),
    ).toBeNull();
  });

  it('flags the same effective client id on the same endpoint even with disjoint topics', () => {
    const disjoint = (
      mqtt: Record<string, unknown>,
      id: string | null = null,
    ) => candidate(mqtt, id, OTHER_PREFIX);
    expect(
      findDuplicateFeed(disjoint({ clientId: 'proact-line1' }), [
        peer('p1', { clientId: 'proact-line1' }),
      ]),
    ).toMatchObject({ peerId: 'p1', reason: 'same_client_id' });
    // an explicit id equal to a peer's derived id
    expect(
      findDuplicateFeed(disjoint({ clientId: 'proact-p1' }), [peer('p1', {})]),
    ).toMatchObject({ reason: 'same_client_id' });
    // derived ids are unique per connection
    expect(findDuplicateFeed(disjoint({}, 'c2'), [peer('p1', {})])).toBeNull();
    expect(findDuplicateFeed(disjoint({}), [peer('p1', {})])).toBeNull();
  });

  it('throws the non-retryable DUPLICATE_FEED error naming the other connection', () => {
    let caught: unknown;
    try {
      assertNoDuplicateFeed(candidate({}), [peer('p1', {})]);
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(AdapterError);
    expect(caught).toMatchObject({
      code: 'DUPLICATE_FEED',
      retryable: false,
      message: expect.stringContaining('"Feed p1" (p1)') as string,
    });
    expect(() => assertNoDuplicateFeed(candidate({}), [])).not.toThrow();
  });
});

describe('duplicate-feed guard and removed profile kinds (P3 3.3a, P8 8.1c)', () => {
  const broker = 'mqtts://broker.test:8883';
  const gateway = (id: string | null, mqtt: Record<string, unknown> = {}) => ({
    id: id ?? 'candidate',
    displayName: `Gateway ${id ?? 'new'}`,
    connectionId: id,
    endpointConfig: {
      mqtt: { brokerUrl: broker, ...mqtt },
      payloadProfile: { ...HDPE_GATEWAY_PROFILE },
    },
  });
  const legacy = {
    id: 'legacy',
    displayName: 'Stored feeds profile',
    endpointConfig: exampleMqttConfig({
      mqtt: { brokerUrl: broker, topics: ['proact/marun/hdpe/#'] },
      payloadProfile: { kind: 'feeds' },
    }),
  };

  it('a stored peer of a removed profile kind never counts', () => {
    const sameTopics = gateway(null, { topics: ['proact/marun/hdpe/#'] });
    expect(findDuplicateFeed(sameTopics, [legacy])).toBeNull();
    expect(findDuplicateFeed(gateway(null), [legacy])).toBeNull();
  });

  it('a gateway peer counts, its topics derived from its prefix whether it states topics or not', () => {
    expect(findDuplicateFeed(gateway(null), [gateway('g1')])).toMatchObject({
      peerId: 'g1',
      reason: 'overlapping_topics',
      detail: 'proact/marun/hdpe/pla overlaps proact/marun/hdpe/pla',
    });
    expect(
      findDuplicateFeed(gateway(null, { topics: ['proact/marun/hdpe/pla'] }), [
        gateway('g1'),
      ]),
    ).toMatchObject({ peerId: 'g1', reason: 'overlapping_topics' });
  });
});
