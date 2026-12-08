import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Roles } from '../../auth/decorators/roles.decorator';
import { CalendarPublishService } from '../../calendar/calendar-publish.service';
import { CalendarVersionsService } from '../../calendar/calendar-versions.service';
import { ETagInterceptor } from '../../common/concurrency/etag.interceptor';
import { IfMatch } from '../../common/concurrency/revision';
import { Ctx } from '../../common/context/ctx.decorator';
import { RequestContext } from '../../common/context/request-context';
import { Idempotent } from '../../common/idempotency/idempotent.decorator';
import { ListResponse } from '../common/response';
import { TenantQueryParamGuard } from '../common/tenant-query-param.guard';
import { CALENDAR_WRITERS } from './calendar-roles';
import {
  CalendarPublishDto,
  CalendarVersionCreateDto,
  CalendarVersionListQueryDto,
  CalendarVersionPatchDto,
  OwnCalendarUnitsQueryDto,
} from './calendar-version-v2.dto';
import {
  CalendarPublishV2View,
  CalendarVersionV2View,
  OwnCalendarUnitsV2View,
  toCalendarVersionView,
  toPublishView,
} from './calendar-v2.view';
import { CalendarInForceV2Service } from './calendar-in-force-v2.service';
import { CalendarsV2Service } from './calendars-v2.service';

/** Versioned site calendars and unit overrides (plan 2.1, CAL01, §15.2). */
@ApiTags('v2 · Calendars')
@ApiBearerAuth()
@UseGuards(TenantQueryParamGuard)
@Controller({ path: 'calendar-versions', version: '2' })
export class CalendarVersionsV2Controller {
  constructor(
    private readonly lists: CalendarsV2Service,
    private readonly versions: CalendarVersionsService,
    private readonly publisher: CalendarPublishService,
    private readonly inForce: CalendarInForceV2Service,
  ) {}

  @Get()
  @ApiOperation({
    summary:
      'List calendar versions of the caller tenant (keyset on createdAt, id)',
  })
  list(
    @Ctx() ctx: RequestContext,
    @Query() query: CalendarVersionListQueryDto,
  ): Promise<ListResponse<CalendarVersionV2View>> {
    return this.lists.listVersions(ctx, query);
  }

  @Get('own-calendar-units')
  @ApiOperation({
    summary: 'Units of a site that run on their own calendar today',
    description:
      'Units whose own calendar governs the plant production day today (`asOfDate`): their newest started ' +
      'published version has not ended (a newer version that has ended hands the unit back to the site calendar). ' +
      'A unit without one uses the site calendar. Before the plant has a published site calendar no production day can ' +
      'be named: `asOfDate` is null and `unitIds` empty. Foreign sites are 404; a plant without a time zone is ' +
      '422 PLANT_TIMEZONE_MISSING.',
  })
  ownCalendarUnits(
    @Ctx() ctx: RequestContext,
    @Query() query: OwnCalendarUnitsQueryDto,
  ): Promise<OwnCalendarUnitsV2View> {
    return this.inForce.ownCalendarUnits(ctx, query.siteId);
  }

  @Get(':id')
  @UseInterceptors(ETagInterceptor)
  @ApiOperation({
    summary:
      'Get one calendar version (ETag = rowVersion); foreign ids are 404',
  })
  @ApiOkResponse({ type: CalendarVersionV2View })
  async get(
    @Ctx() ctx: RequestContext,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<CalendarVersionV2View> {
    return this.inForce.view(ctx, await this.versions.get(ctx, id));
  }

  @Post()
  @Idempotent()
  @Roles(...CALENDAR_WRITERS)
  @UseInterceptors(ETagInterceptor)
  @ApiOperation({
    summary:
      'Create a draft calendar version (next version of the site calendar or unit override)',
    description:
      'Requires `Idempotency-Key`. siteId / unitId must be of the tenant (422 INVALID_REFERENCE). The time zone ' +
      'is always the plant’s: another `timezone` is 422 TIMEZONE_NOT_PLANT_ZONE, a plant without a zone 422 ' +
      'PLANT_TIMEZONE_MISSING. The calendar version in force owns the production day start (Task 1.5): it ' +
      'defaults to the plant clock’s on effectiveFrom, and the plant’s first calendar must name it (422 ' +
      'OPERATIONAL_DAY_START_REQUIRED). It must be a shift start on every working weekday (422 ' +
      'DAY_START_OFF_SHIFT_BOUNDARY) and exist in the plant zone (422 DAY_START_IN_DST_GAP). One production day ' +
      'per plant, over the whole span [effectiveFrom, effectiveTo): every site calendar and the plant clock in force ' +
      'there start it at the same time (422 DAY_START_DIFFERS_FROM_SITE, `details.siteId`, `details.sites`), and so ' +
      'does every unit calendar in force there (422 DAY_START_DIFFERS_FROM_UNIT_OVERRIDE, `details.unitIds`, ' +
      '`details.units` with each unit and its day start); a unit override or another site’s version before the ' +
      'plant has a published site calendar is 422 NO_PUBLISHED_CALENDAR. ' +
      'Two weeks are generated to validate it (422 OVERLAPPING_SHIFTS, DUPLICATE_SHIFT_NAME, INVALID_EXCLUSION, ...).',
  })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiCreatedResponse({ type: CalendarVersionV2View })
  async create(
    @Ctx() ctx: RequestContext,
    @Body() body: CalendarVersionCreateDto,
  ): Promise<CalendarVersionV2View> {
    return toCalendarVersionView(await this.versions.create(ctx, body));
  }

  @Patch(':id')
  @Roles(...CALENDAR_WRITERS)
  @UseInterceptors(ETagInterceptor)
  @ApiOperation({
    summary: 'Edit a draft calendar version',
    description:
      'Requires `If-Match: "<rowVersion>"` (428 without, 412 when stale). A published version is immutable: ' +
      '409 CALENDAR_VERSION_PUBLISHED (create a new version instead). The time zone stays the plant’s: ' +
      'another `timezone` is 422 TIMEZONE_NOT_PLANT_ZONE. The day-start rules of create apply (422 ' +
      'DAY_START_OFF_SHIFT_BOUNDARY, DAY_START_IN_DST_GAP, DAY_START_DIFFERS_FROM_SITE, ' +
      'DAY_START_DIFFERS_FROM_UNIT_OVERRIDE, NO_PUBLISHED_CALENDAR).',
  })
  @ApiHeader({ name: 'If-Match', required: true })
  @ApiOkResponse({ type: CalendarVersionV2View })
  async update(
    @Ctx() ctx: RequestContext,
    @Param('id', new ParseUUIDPipe()) id: string,
    @IfMatch() expectedRevision: number,
    @Body() body: CalendarVersionPatchDto,
  ): Promise<CalendarVersionV2View> {
    return toCalendarVersionView(
      await this.versions.update(ctx, { id, expectedRevision }, body),
    );
  }

  @Post(':id/publish')
  @HttpCode(HttpStatus.OK)
  @Idempotent()
  @Roles(...CALENDAR_WRITERS)
  @ApiOperation({
    summary: 'Publish a calendar version and generate its shift instances',
    description:
      'Requires `Idempotency-Key`. Generates instances of the governed units from max(effectiveFrom, today − 366 d) ' +
      'to today + 90 d: future dates are regenerated, past dates only filled. Re-publishing needs a reason ' +
      '(409 ALREADY_PUBLISHED without) and may regenerate past dates from regenerateFrom (audited). The drafter of a ' +
      'draft cannot publish it (403 SEPARATION_OF_DUTIES), except a SuperAdmin. "Today" is the plant clock’s; a ' +
      'draft stored in another zone than the plant’s is 422 TIMEZONE_NOT_PLANT_ZONE, and a draft meets the ' +
      'day-start rules of create again (Task 1.5; a unit override or another site’s draft before the plant has a ' +
      'published site calendar is 422 NO_PUBLISHED_CALENDAR). Re-publishing a stored version only has to generate.',
  })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  async publish(
    @Ctx() ctx: RequestContext,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: CalendarPublishDto,
  ): Promise<CalendarPublishV2View> {
    const result = await this.publisher.publishByWriter(ctx, id, body);
    return toPublishView(
      result,
      await this.inForce.isInForce(ctx, result.version),
    );
  }
}
