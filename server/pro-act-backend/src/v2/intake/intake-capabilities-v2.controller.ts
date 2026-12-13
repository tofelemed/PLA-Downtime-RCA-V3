import { Controller, Get, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { gatewayTopicOf } from '../../intake/adapters/mqtt/gateway/gateway-topic';
import { GATEWAY_MESSAGE_TYPES } from '../../intake/adapters/mqtt/gateway/message-types/registry';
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
      'The MQTT gateway is the only plant-data source. `sourceType pi_web_api` is refused (422 ' +
      'SOURCE_TYPE_REMOVED) and any MQTT payload profile kind other than `gateway` is refused (422 ' +
      'INVALID_ENDPOINT_CONFIG, problem PROFILE_KIND_REMOVED). `gateway` lists the message types the MQTT ' +
      'gateway intake reads (payload profile kind `gateway`): `pla` and `downtime` since 12 Dec 2026.',
  })
  @ApiOkResponse({ type: IntakeCapabilitiesV2View })
  capabilities(): IntakeCapabilitiesV2View {
    return { gateway: gatewayCapabilities() };
  }
}

/** The message types the gateway intake reads, with their topic under `<prefix>` (the connection's topicPrefix). */
function gatewayCapabilities(): GatewayCapabilitiesV2View {
  return {
    messageTypes: Object.values(GATEWAY_MESSAGE_TYPES).map((type) => ({
      messageType: type.name,
      topic: gatewayTopicOf(type.name, '<prefix>'),
      retained: type.retained,
      schemaId: type.schemaId,
    })),
  };
}
