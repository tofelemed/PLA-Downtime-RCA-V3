import { ApiProperty } from '@nestjs/swagger';

/** One message type the MQTT gateway intake reads (`docs/MQTT_PAYLOADS_FOR_OT.md`). */
export class GatewayMessageTypeV2View {
  @ApiProperty({ enum: ['pla_declared', 'downtime_stop'] })
  messageType: string;

  @ApiProperty({
    description:
      'Where the gateway publishes it; `<prefix>` is the connection topicPrefix (`<prefix>/pla`, ' +
      '`<prefix>/downtime`).',
  })
  topic: string;

  @ApiProperty({
    description:
      'Published retained (none of the types read since 12 Dec 2026).',
  })
  retained: boolean;

  @ApiProperty({
    description: 'The section of the OT payload document that defines it.',
  })
  schemaId: string;
}

/** The MQTT gateway message types this deployment decodes (P3 3.3a; no schema version since 12 Dec 2026). */
export class GatewayCapabilitiesV2View {
  @ApiProperty({ type: [GatewayMessageTypeV2View] })
  messageTypes: GatewayMessageTypeV2View[];
}

/** `GET /v2/intake/capabilities`: which intake paths this deployment runs (P3 3.2, 3.3a). */
export class IntakeCapabilitiesV2View {
  @ApiProperty({ type: GatewayCapabilitiesV2View })
  gateway: GatewayCapabilitiesV2View;
}
