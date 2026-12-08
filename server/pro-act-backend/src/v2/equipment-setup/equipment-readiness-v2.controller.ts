import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Ctx } from '../../common/context/ctx.decorator';
import { RequestContext } from '../../common/context/request-context';
import { TenantQueryParamGuard } from '../common/tenant-query-param.guard';
import { EquipmentReadinessService } from './equipment-readiness.service';
import { EquipmentReadinessQueryDto } from './readiness-v2.dto';
import { EquipmentReadinessView } from './readiness-v2.view';
import { GoLiveService } from './go-live.service';
import { GoLiveCheckQueryDto } from './go-live-v2.dto';
import { GoLiveCheckV2View } from './go-live-v2.view';

/** Read-only evidence snapshot: existing versions/samples only, no first-use defaults or workflow commands. */
@ApiTags('v2 · Equipment setup')
@ApiBearerAuth()
@UseGuards(TenantQueryParamGuard)
@Controller({ path: 'equipment-setup', version: '2' })
export class EquipmentReadinessV2Controller {
  constructor(
    private readonly readiness: EquipmentReadinessService,
    private readonly goLives: GoLiveService,
  ) {}
  @Get('readiness')
  @ApiOperation({
    summary:
      'Read equipment configuration, approval and telemetry gaps for one unit/product/window (maximum 31 days); no writes or automatic certification.',
  })
  @ApiOkResponse({ type: EquipmentReadinessView })
  read(
    @Ctx() context: RequestContext,
    @Query() query: EquipmentReadinessQueryDto,
  ): Promise<EquipmentReadinessView> {
    return this.readiness.read(context, query);
  }

  @Get('go-live')
  @ApiOperation({
    summary:
      'The go-live gate of a unit (7.8): its gate checks over [from, from + 31 d) for each product of its approved ' +
      'profiles in force at `from` (default now), the failing ones and its live state. Never writes.',
  })
  @ApiOkResponse({ type: GoLiveCheckV2View })
  goLive(
    @Ctx() context: RequestContext,
    @Query() query: GoLiveCheckQueryDto,
  ): Promise<GoLiveCheckV2View> {
    return this.goLives.check(
      context,
      query.unitId,
      query.from ? new Date(query.from) : undefined,
    );
  }
}
