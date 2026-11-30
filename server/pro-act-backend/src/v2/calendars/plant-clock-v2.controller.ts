import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { PlantClockService } from '../../calendar/plant-clock.service';
import { Ctx } from '../../common/context/ctx.decorator';
import { RequestContext } from '../../common/context/request-context';
import { TenantQueryParamGuard } from '../common/tenant-query-param.guard';
import { PlantClockQueryDto } from './plant-clock-v2.dto';
import { PlantClockV2View } from './plant-clock-v2.view';

/** The plant clock (Task 1.3, decision 8): read by any authenticated user of the plant, tenant from identity. */
@ApiTags('v2 · Calendars')
@ApiBearerAuth()
@UseGuards(TenantQueryParamGuard)
@Controller({ path: 'plant-clock', version: '2' })
export class PlantClockV2Controller {
  constructor(private readonly plantClock: PlantClockService) {}

  @Get()
  @ApiOperation({
    summary:
      'The plant clock: zone, week, weekend, month calendar and the production day of an instant',
    description:
      'Computed by the server in the plant zone from the day start of the published site calendar version ' +
      'in force. Without a published calendar the production-day fields are null and a range is 422 ' +
      'NO_PUBLISHED_CALENDAR. 422 INVALID_DATE_RANGE for only one of fromDate / toDate, toDate before ' +
      'fromDate or a range over REPORT_MAX_WINDOW_DAYS days; 422 PLANT_TIMEZONE_MISSING for a plant without ' +
      'a valid IANA zone; 422 VALIDATION_FAILED (field at) for an instant without seconds and an offset.',
  })
  @ApiOkResponse({ type: PlantClockV2View })
  view(
    @Ctx() ctx: RequestContext,
    @Query() query: PlantClockQueryDto,
  ): Promise<PlantClockV2View> {
    return this.plantClock.view(ctx, query);
  }
}
