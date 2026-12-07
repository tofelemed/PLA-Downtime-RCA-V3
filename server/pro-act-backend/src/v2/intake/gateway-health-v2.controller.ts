import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Ctx } from '../../common/context/ctx.decorator';
import { RequestContext } from '../../common/context/request-context';
import { TenantQueryParamGuard } from '../common/tenant-query-param.guard';
import { GatewayHealthV2Service } from './gateway-health-v2.service';
import { GatewayHealthV2View } from './gateway-health-v2.view';

/** The gateway feed of an MQTT connection (P3 3.7, I15): gateways, arrivals, point issues, open feed alerts. */
@ApiTags('v2 · Connections')
@ApiBearerAuth()
@UseGuards(TenantQueryParamGuard)
@Controller({ path: 'connections/:id/gateway-health', version: '2' })
export class GatewayHealthV2Controller {
  constructor(private readonly health: GatewayHealthV2Service) {}

  @Get()
  @ApiOperation({
    summary: 'The gateway health of a connection',
    description:
      'Any member of the tenant. Each gateway with its last heartbeat (offline when OFFLINE or silent for more ' +
      'than 3 × its heartbeat interval at the time of the read), the newest arrival per message type and unit, ' +
      'the measurement points that need a person, and the open feed alerts (gateway offline, PLA missing for a ' +
      'shift, PLA left DETECTED). A foreign connection is 404.',
  })
  @ApiOkResponse({ type: GatewayHealthV2View })
  read(
    @Ctx() ctx: RequestContext,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<GatewayHealthV2View> {
    return this.health.health(ctx, id);
  }
}
