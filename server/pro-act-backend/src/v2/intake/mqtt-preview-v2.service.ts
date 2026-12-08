import { Injectable, UnprocessableEntityException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  RequestContext,
  requireTenantId,
} from '../../common/context/request-context';
import { IntegrationConnectionService } from '../../intake/connections/integration-connection.service';
import { IntegrationConnection } from '../../intake/entities/integration-connection.entity';
import { CanonicalEnvelope } from '../../intake/envelope/canonical-envelope';
import { parseMqttConfig } from '../../intake/adapters/mqtt/mqtt-config';
import { decodeMqttMessage } from '../../intake/adapters/mqtt/profiles';
import { plantTimeZoneOf } from '../../intake/adapters/mqtt/gateway/gateway-profile';
import { Signal } from '../../signals/entities/signal.entity';
import { MqttPreviewV2Dto } from './mqtt-preview-v2.dto';
import {
  GATEWAY_BINDING_STATUS,
  gatewayFactsOf,
  messageTypeOf,
} from './mqtt-preview-gateway';

@Injectable()
export class MqttPreviewV2Service {
  constructor(
    private readonly connections: IntegrationConnectionService,
    @InjectRepository(Signal) private readonly signals: Repository<Signal>,
  ) {}

  async preview(context: RequestContext, id: string, body: MqttPreviewV2Dto) {
    const connection = await this.connections.get(context, id);
    if (connection.sourceType !== 'mqtt')
      throw new UnprocessableEntityException({
        code: 'MQTT_REQUIRED',
        message: 'Choose an MQTT connection',
      });
    const zone = await plantTimeZoneOf(
      this.signals.manager,
      requireTenantId(context),
    );
    const decoded = decodePacket(connection, context, body, zone);
    if (!decoded.ok)
      return { ok: false, code: decoded.code, detail: decoded.detail };
    return previewView(decoded.envelope);
  }
}

function decodePacket(
  connection: IntegrationConnection,
  context: RequestContext,
  body: MqttPreviewV2Dto,
  plantTimeZone: string | null,
) {
  const config = parseMqttConfig(connection.endpointConfig);
  return decodeMqttMessage({
    connection: {
      tenantId: requireTenantId(context),
      connectionId: connection.id,
      configVersion: connection.configVersion,
      config,
      plantTimeZone,
    },
    topic: body.topic,
    payload: Buffer.from(body.payload, 'utf8'),
    receivedAt: new Date(body.receivedAt),
    retained: body.retained ?? false,
    qos: config.mqtt.qos,
    dup: false,
  });
}
/**
 * Every MQTT message is a gateway message (P8 8.1c): read by its message type and handler, never through a signal
 * binding of a source key.
 */
function previewView(envelope: CanonicalEnvelope) {
  const messageType = messageTypeOf(envelope);
  return {
    ok: true,
    kind: envelope.kind,
    observedAt: envelope.observedAt,
    quality: envelope.quality,
    values: envelope.values,
    messageType,
    gateway: gatewayFactsOf(envelope),
    startTime: envelope.startTime ?? null,
    endTime: envelope.endTime ?? null,
    bindingStatus: messageType ? GATEWAY_BINDING_STATUS[messageType] : null,
  };
}
