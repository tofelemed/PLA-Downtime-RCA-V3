import { Controller, Get, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { legacyIntakeEnabled } from '../../intake/legacy-intake';
import { TenantQueryParamGuard } from '../common/tenant-query-param.guard';
import { IntakeCapabilitiesV2View } from './intake-capabilities-v2.view';

/** The intake paths of this deployment, so the Connectivity console offers only what runs (P3 3.2). */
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
      'attribute-mappings and field-catalog answer 404 LEGACY_INTAKE_OFF.',
  })
  @ApiOkResponse({ type: IntakeCapabilitiesV2View })
  capabilities(): IntakeCapabilitiesV2View {
    return { legacyIntakeEnabled: legacyIntakeEnabled() };
  }
}
