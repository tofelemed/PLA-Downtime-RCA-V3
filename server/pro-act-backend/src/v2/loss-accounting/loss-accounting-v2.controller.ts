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
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { POLICY_NOT_APPROVED_NOTE } from '../../policies/policy-errors';
import { Roles } from '../../auth/decorators/roles.decorator';
import { Ctx } from '../../common/context/ctx.decorator';
import { RequestContext } from '../../common/context/request-context';
import { Idempotent } from '../../common/idempotency/idempotent.decorator';
import { ListResponse } from '../common/response';
import { TenantQueryParamGuard } from '../common/tenant-query-param.guard';
import {
  AdjustmentApproveDto,
  AdjustmentRejectDto,
} from '../periods/period-v2.dto';
import { LossAccountingDecisionsService } from './loss-accounting-decisions.service';
import {
  LOSS_ACCOUNTING_APPROVERS,
  LOSS_ACCOUNTING_WRITERS,
} from './loss-accounting-roles';
import {
  LossAccountingQueryDto,
  LossAccountingVersionDto,
  LossAccountingVersionListQueryDto,
} from './loss-accounting-v2.dto';
import { LossAccountingV2Service } from './loss-accounting-v2.service';
import {
  LossAccountingV2View,
  LossAccountingVersionV2View,
  toLossAccountingVersionView as toVersionView,
} from './loss-accounting-v2.view';

/**
 * The production loss accounting policy in force (declared mode, D1-D12): the loss basis (computed from the plan or
 * declared by OT), the target source and the tolerances. A unit is declared only where its PLA cadence row applies,
 * which also cuts its periods per shift or per production day (P4, `unit-period-grains`). Versions are
 * maker-checker: drafted by the plant administrator, the integration owner or production accounting, in force only
 * once another approver (production accounting or the manager) approves them.
 */
@ApiTags('v2 · Production periods')
@ApiBearerAuth()
@UseGuards(TenantQueryParamGuard)
@Controller({ path: 'loss-accounting', version: '2' })
export class LossAccountingV2Controller {
  constructor(
    private readonly versions: LossAccountingV2Service,
    private readonly decisions: LossAccountingDecisionsService,
  ) {}

  @Get()
  @ApiResponse({ status: 422, description: POLICY_NOT_APPROVED_NOTE })
  @ApiOperation({
    summary:
      'The loss accounting version in force for a unit (its override, else tenant-wide), with the unit’s basis and grain on a date',
    description:
      '`unit` (with `unitId`): the unit’s loss basis, period grain and PLA cadence row on `date` (default: the plant’s operational date now); ' +
      '`anyDeclared`: some unit of the plant is declared on that date. Without a plant time zone or published calendar `unit` is null and `anyDeclared` false (still 200).',
  })
  current(
    @Ctx() ctx: RequestContext,
    @Query() query: LossAccountingQueryDto,
  ): Promise<LossAccountingV2View> {
    return this.versions.currentView(ctx, query);
  }

  @Get('versions')
  @ApiOperation({
    summary:
      'Loss accounting versions (drafts, approved, rejected), newest first; keyset on createdAt, id',
  })
  list(
    @Ctx() ctx: RequestContext,
    @Query() query: LossAccountingVersionListQueryDto,
  ): Promise<ListResponse<LossAccountingVersionV2View>> {
    return this.decisions.list(ctx, query);
  }

  @Post('versions')
  @HttpCode(HttpStatus.CREATED)
  @Idempotent()
  @Roles(...LOSS_ACCOUNTING_WRITERS)
  @ApiOperation({
    summary:
      'Draft a loss accounting version from the version in force; fields left out are kept. It applies only once approved (from approval time, or from a past effectiveFrom while commissioning).',
    description:
      'Requires `Idempotency-Key`. 403 TENANT_SCOPE_REQUIRED for a tenant-wide version without a tenant-wide grant; ' +
      '400 VALIDATION_FAILED for `grain` or `accountingUnitId` (P4: the PLA cadence owns both); 422 INVALID_REFERENCE (unit, accountingProductId), INVALID_POLICY (the policy parser refuses the merged body); ' +
      '422 INVALID_EFFECTIVE_FROM / BACKDATE_REASON_REQUIRED, 409 BACKDATE_REWRITES_HISTORY / BACKDATE_OVERLAPS_CALCULATION (commissioning backdate).',
  })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  async write(
    @Ctx() ctx: RequestContext,
    @Body() body: LossAccountingVersionDto,
  ): Promise<LossAccountingVersionV2View> {
    return toVersionView(await this.versions.draft(ctx, body));
  }

  @Get('versions/:id')
  @ApiOperation({
    summary: 'One loss accounting version; foreign or out-of-scope ids are 404',
  })
  async get(
    @Ctx() ctx: RequestContext,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<LossAccountingVersionV2View> {
    return toVersionView(await this.decisions.get(ctx, id));
  }

  @Post('versions/:id/approve')
  @HttpCode(HttpStatus.OK)
  @Idempotent()
  @Roles(...LOSS_ACCOUNTING_APPROVERS)
  @ApiOperation({
    summary:
      'Approve a draft version (another approver than the author): in force from now, the previous version of the scope ends; calculated periods keep theirs until recalculated.',
    description:
      'SuperAdmin bypasses independence checks; it may perform every stage itself. Required data and workflow states still apply. ' +
      'Requires `Idempotency-Key`. 403 FORBIDDEN_ROLE unless a production_accountant or manager_approver; 403 SEPARATION_OF_DUTIES for the author; ' +
      '403 TENANT_SCOPE_REQUIRED (tenant-wide version); 409 INVALID_TRANSITION when not proposed; ' +
      '409 STALE_DRAFT when the version it was prepared from is no longer in force. A draft with a commissioning ' +
      'backdate takes effect at its requestedEffectiveFrom; the checks are repeated now: 409 BACKDATE_REWRITES_HISTORY, ' +
      '409 BACKDATE_OVERLAPS_CALCULATION (details.periods); 422 DAY_CADENCE_IN_FORCE (details.unitIds) when a computed version would apply to a unit with production-day periods from its effective date (its PLA cadence goes back to shifts first).',
  })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  async approve(
    @Ctx() ctx: RequestContext,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: AdjustmentApproveDto,
  ): Promise<LossAccountingVersionV2View> {
    return toVersionView(await this.decisions.approve(ctx, id, body.reason));
  }

  @Post('versions/:id/reject')
  @HttpCode(HttpStatus.OK)
  @Idempotent()
  @Roles(...LOSS_ACCOUNTING_APPROVERS)
  @ApiOperation({
    summary:
      'Reject a draft version with a reason (another approver than the author); the version in force stays',
    description:
      'SuperAdmin bypasses independence checks; it may perform every stage itself. Required data and workflow states still apply. ' +
      'Requires `Idempotency-Key`. 403 FORBIDDEN_ROLE / SEPARATION_OF_DUTIES / TENANT_SCOPE_REQUIRED; 409 INVALID_TRANSITION when not proposed.',
  })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  async reject(
    @Ctx() ctx: RequestContext,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: AdjustmentRejectDto,
  ): Promise<LossAccountingVersionV2View> {
    return toVersionView(await this.decisions.reject(ctx, id, body.reason));
  }
}
