import {
  contractSample,
  GATEWAY_CONNECTION_ID,
  HDPE_GATEWAY_PROFILE,
  TOPIC,
} from '../../../test/fixtures/mqtt/gateway';
import { RequestContext } from '../../common/context/request-context';
import { MqttPreviewV2Service } from './mqtt-preview-v2.service';

const CONTEXT = {
  userId: 'u-admin',
  tenantId: 't1',
} as unknown as RequestContext;

const GATEWAY_CONNECTION = {
  id: GATEWAY_CONNECTION_ID,
  sourceType: 'mqtt',
  configVersion: 1,
  endpointConfig: {
    mqtt: {
      brokerUrl: 'mqtts://broker.test:8883',
      topics: ['proact/marun/hdpe/#'],
    },
    payloadProfile: HDPE_GATEWAY_PROFILE,
  },
};

function previewOf(sample: number, topic: string, receivedAt: string) {
  const query = jest.fn().mockResolvedValue([{ timezone: 'Asia/Tehran' }]);
  const service = new MqttPreviewV2Service(
    { get: jest.fn().mockResolvedValue(GATEWAY_CONNECTION) } as never,
    { manager: { query } } as never,
  );
  return service.preview(CONTEXT, GATEWAY_CONNECTION_ID, {
    topic,
    payload: JSON.stringify(contractSample(sample)),
    receivedAt,
  });
}

/**
 * P3 3.10: gateway message types are judged by their own handler. Since P8 8.1c every MQTT message is a gateway
 * message: the preview has no signal binding, source key or feed figures.
 */
describe('MqttPreviewV2Service, gateway messages', () => {
  it('reads a pla_declared message as a PLA declaration', async () => {
    const result = await previewOf(1, TOPIC.pla, '2026-11-03T14:42:11Z');
    expect(result).toMatchObject({
      ok: true,
      messageType: 'pla_declared',
      bindingStatus: 'pla_declaration',
      gateway: {
        eventId: 'MRN-HDPE-EXT1-PLA-20261103-SHIFT-DAY',
        revision: '1',
      },
    });
    for (const removed of ['sourceKey', 'binding', 'feed', 'feedFacts']) {
      expect(result).not.toHaveProperty(removed);
    }
  });

  it('reads a downtime_stop message as a downtime stop', async () => {
    const result = await previewOf(4, TOPIC.downtime, '2026-11-03T12:05:22Z');
    expect(result).toMatchObject({
      messageType: 'downtime_stop',
      bindingStatus: 'downtime_stop',
    });
  });

  it('reads a measurement message as a measurement batch', async () => {
    const result = await previewOf(
      9,
      TOPIC.measurement('DRY1'),
      '2026-11-04T08:13:02Z',
    );
    expect(result).toMatchObject({
      messageType: 'measurement',
      bindingStatus: 'measurement_batch',
    });
  });
});
