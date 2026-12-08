import {
  Body,
  Controller,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiHeader,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Roles } from '../../auth/decorators/roles.decorator';
import { Ctx } from '../../common/context/ctx.decorator';
import { RequestContext } from '../../common/context/request-context';
import { Idempotent } from '../../common/idempotency/idempotent.decorator';
import { TenantQueryParamGuard } from '../common/tenant-query-param.guard';
import { GoLiveV2Dto } from '../equipment-setup/go-live-v2.dto';
import { GoLiveService } from '../equipment-setup/go-live.service';
import { UNIT_GO_LIVE_ROLES } from './unit-go-live-roles';
import { UnitV2View } from './unit-v2.view';

/** Marking a unit live (7.8, R9): its own controller in `V2Module`, beside the readiness services the gate runs. */
@ApiTags('v2 · Units')
@ApiBearerAuth()
@UseGuards(TenantQueryParamGuard)
@Controller({ path: 'units', version: '2' })
export class UnitGoLiveV2Controller {
  constructor(private readonly goLives: GoLiveService) {}

  @Post(':id/go-live')
  @Idempotent()
  @HttpCode(200)
  @Roles(...UNIT_GO_LIVE_ROLES)
  @ApiOperation({
    summary: 'Mark a unit live through the go-live gate (7.8)',
    description:
      'Requires `Idempotency-Key` and a plant-wide grant. Runs the gate (`GET /v2/equipment-setup/go-live`) on the ' +
      'server: 422 READINESS_FAILED (`details.failing`) while a gate check is missing or needs attention; ' +
      '409 UNIT_ALREADY_LIVE; 409 MASTER_DATA_RETIRED for a retired unit; 400 GO_LIVE_IN_FUTURE for a future ' +
      '`from`. Stores who and when and the checks. Retire and restore keep the live state; live gates no calculation.',
  })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  goLive(
    @Ctx() ctx: RequestContext,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: GoLiveV2Dto,
  ): Promise<UnitV2View> {
    return this.goLives.goLive(ctx, id, body);
  }
}
