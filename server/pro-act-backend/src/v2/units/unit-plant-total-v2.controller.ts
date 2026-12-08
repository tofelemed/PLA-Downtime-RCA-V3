import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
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
import { UnitPlantTotalVersionsService } from '../../plant-model/unit-plant-total-versions.service';
import { ListResponse } from '../common/response';
import { TenantQueryParamGuard } from '../common/tenant-query-param.guard';
import { MASTER_DATA_WRITERS } from '../master-data/common/master-data-writer';
import { APPROVE_DESCRIPTION, ApproveDto } from '../profiles/profile-v2.dto';
import { PROFILE_APPROVERS } from '../profiles/profile-roles';
import {
  UnitPlantTotalVersionCreateDto,
  UnitPlantTotalVersionListQueryDto,
} from './unit-plant-total-v2.dto';
import {
  toUnitPlantTotalVersionView,
  UnitPlantTotalVersionV2View,
} from './unit-plant-total-v2.view';
import { UnitPlantTotalV2Service } from './unit-plant-total-v2.service';

const IDEMPOTENCY = { name: 'Idempotency-Key', required: true };
const MONTH_CLOSED =
  '409 MONTH_CLOSED (details.earliestFrom) when it would start inside a month whose close is not open: a closed month keeps its totals.';

/**
 * "Counts in plant total" as an effective-dated change (P5 review I7, owner rule): a master-data writer drafts it, a
 * manager approver who did not draft it approves it (SuperAdmin may approve its own). Reports read the version in
 * force at their window's end; a month close each period's version.
 */
@ApiTags('v2 · Units')
@ApiBearerAuth()
@UseGuards(TenantQueryParamGuard)
@Controller({ path: 'unit-plant-total-versions', version: '2' })
export class UnitPlantTotalV2Controller {
  constructor(
    private readonly lists: UnitPlantTotalV2Service,
    private readonly versions: UnitPlantTotalVersionsService,
  ) {}

  @Get()
  @ApiOperation({
    summary:
      'List plant-total setting versions of the caller’s units (keyset on effectiveFrom, id)',
  })
  list(
    @Ctx() ctx: RequestContext,
    @Query() query: UnitPlantTotalVersionListQueryDto,
  ): Promise<ListResponse<UnitPlantTotalVersionV2View>> {
    return this.lists.list(ctx, query);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get one plant-total setting version; foreign ids are 404',
  })
  async get(
    @Ctx() ctx: RequestContext,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<UnitPlantTotalVersionV2View> {
    return toUnitPlantTotalVersionView(await this.versions.get(ctx, id));
  }

  @Post()
  @Idempotent()
  @Roles(...MASTER_DATA_WRITERS)
  @ApiOperation({
    summary: 'Draft a change of a unit’s “counts in plant total”',
    description: `Requires \`Idempotency-Key\`. The unit in scope (422 INVALID_REFERENCE). ${MONTH_CLOSED}`,
  })
  @ApiHeader(IDEMPOTENCY)
  async create(
    @Ctx() ctx: RequestContext,
    @Body() body: UnitPlantTotalVersionCreateDto,
  ): Promise<UnitPlantTotalVersionV2View> {
    return toUnitPlantTotalVersionView(await this.versions.create(ctx, body));
  }

  @Post(':id/approve')
  @HttpCode(HttpStatus.OK)
  @Idempotent()
  @Roles(...PROFILE_APPROVERS)
  @ApiOperation({
    summary: 'Approve a draft plant-total setting version',
    description: `${APPROVE_DESCRIPTION} ${MONTH_CLOSED}`,
  })
  @ApiHeader(IDEMPOTENCY)
  async approve(
    @Ctx() ctx: RequestContext,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: ApproveDto,
  ): Promise<UnitPlantTotalVersionV2View> {
    return toUnitPlantTotalVersionView(
      await this.versions.approve(ctx, id, body.supersede ?? false),
    );
  }

  @Post(':id/retire')
  @HttpCode(HttpStatus.OK)
  @Idempotent()
  @Roles(...PROFILE_APPROVERS)
  @ApiOperation({
    summary: 'Retire a plant-total setting version (draft or approved)',
    description: `Requires \`Idempotency-Key\`. An approved version: ${MONTH_CLOSED}`,
  })
  @ApiHeader(IDEMPOTENCY)
  async retire(
    @Ctx() ctx: RequestContext,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<UnitPlantTotalVersionV2View> {
    return toUnitPlantTotalVersionView(await this.versions.retire(ctx, id));
  }
}
