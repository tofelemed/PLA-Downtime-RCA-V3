import { Controller, Get, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { gatewayTopicOf } from '../../intake/adapters/mqtt/gateway/gateway-topic';
import { GATEWAY_SCHEMA_VERSION } from '../../intake/adapters/mqtt/gateway/message-types/message-type';
import { GATEWAY_MESSAGE_TYPES } from '../../intake/adapters/mqtt/gateway/message-types/registry';
import { legacyIntakeEnabled } from '../../intake/legacy-intake';
import { TenantQueryParamGuard } from '../common/tenant-query-param.guard';
import {
  GatewayCapabilitiesV2View,
  IntakeCapabilitiesV2View,
} from './intake-capabilities-v2.view';

/** The intake paths of this deployment, so the Connectivity console offers only what runs (P3 3.2, 3.3a). */
@ApiTags('v2 · Connections')
@ApiBearerAuth()
@UseGuards(TenantQueryParamGuard)
@Controller({ path: 'intake', version: '2' })
export class IntakeCapabilitiesV2Controller {
  @Get('capabilities')
  @ApiOperation({
    summary: 'Which intake paths this deployment runs (any plant member)',
    description:
      '`legacyIntakeEnabled` follows LEGACY_INTAKE_ENABLED (default false). While false, `sourceType pi_web_api` ' +
      'is refused (422 SOURCE_TYPE_SWITCHED_OFF), the legacy MQTT profile kinds are refused (422 ' +
      'INVALID_ENDPOINT_CONFIG, problem PROFILE_KIND_SWITCHED_OFF) and external-production-reports, ' +
      'attribute-mappings and field-catalog answer 404 LEGACY_INTAKE_OFF. `gateway` lists the message types of ' +
      'the MQTT gateway contract (payload profile kind `gateway`).',
  })
  @ApiOkResponse({ type: IntakeCapabilitiesV2View })
  capabilities(): IntakeCapabilitiesV2View {
    return {
      legacyIntakeEnabled: legacyIntakeEnabled(),
      gateway: gatewayCapabilities(),
    };
  }
}

/** The four message types of contract 1.0 with their topic under `<prefix>` (the connection's topicPrefix). */
function gatewayCapabilities(): GatewayCapabilitiesV2View {
  return {
    schemaVersion: GATEWAY_SCHEMA_VERSION,
    messageTypes: Object.values(GATEWAY_MESSAGE_TYPES).map((type) => ({
      messageType: type.name,
      topic: gatewayTopicOf(type.name, '<prefix>'),
      retained: type.retained,
      schemaId: type.schemaId,
    })),
  };
}
