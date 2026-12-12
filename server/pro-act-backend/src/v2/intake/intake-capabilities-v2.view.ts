import { ApiProperty } from '@nestjs/swagger';

/** One message type of MQTT contract 1.0 (P3 3.3a). */
export class GatewayMessageTypeV2View {
  @ApiProperty({
    enum: ['pla_declared', 'downtime_stop', 'measurement'],
  })
  messageType: string;

  @ApiProperty({
    description:
      'Where the gateway publishes it; `<prefix>` is the connection topicPrefix (`<prefix>/pla`, ' +
      '`<prefix>/measurement/{unit_code}`).',
  })
  topic: string;

  @ApiProperty({
    description:
      'Published retained (none of the types read since 12 Dec 2026).',
  })
  retained: boolean;

  @ApiProperty({ description: '`$id` of its closed JSON Schema.' })
  schemaId: string;
}

/** The MQTT gateway contract this deployment decodes (P3 3.3a). */
export class GatewayCapabilitiesV2View {
  @ApiProperty({ enum: ['1.0'] })
  schemaVersion: '1.0';

  @ApiProperty({ type: [GatewayMessageTypeV2View] })
  messageTypes: GatewayMessageTypeV2View[];
}

/** `GET /v2/intake/capabilities`: which intake paths this deployment runs (P3 3.2, 3.3a). */
export class IntakeCapabilitiesV2View {
  @ApiProperty({ type: GatewayCapabilitiesV2View })
  gateway: GatewayCapabilitiesV2View;
}
