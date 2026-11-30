import { ApiProperty } from '@nestjs/swagger';

/** `GET /v2/intake/capabilities`: which intake paths this deployment runs (P3 3.2). */
export class IntakeCapabilitiesV2View {
  @ApiProperty({
    description:
      'LEGACY_INTAKE_ENABLED: PI Web API connections, external reports, attribute mappings and the legacy MQTT ' +
      'profile kinds are available. False (the default): the MQTT gateway is the only plant-data source.',
  })
  legacyIntakeEnabled: boolean;
}
