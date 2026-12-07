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
import { ALL_PLANT_RULE_APPROVERS } from '../../policies/plant-policy-roles';
import { PolicyDecisionsService } from '../../policies/policy-decisions.service';
import { PolicyVersionsQueryService } from '../../policies/policy-versions-query.service';
import { ListResponse } from '../common/response';
import { TenantQueryParamGuard } from '../common/tenant-query-param.guard';
import { AdjustmentApproveDto } from '../periods/period-v2.dto';
import {
  PolicyCurrentQueryDto,
  PolicyVersionListQueryDto,
  PolicyVersionRejectDto,
} from './policy-versions-v2.dto';
import {
  PolicyCurrentV2View,
  PolicyVersionV2View,
  toPolicyVersionView,
} from './policy-versions-v2.view';

const INDEPENDENCE =
  'SuperAdmin bypasses independence checks; it may perform every stage itself. Required data and workflow states still apply. ';
const SELF_DECISION =
  "403 SEPARATION_OF_DUTIES for the author unless SuperAdmin; a SuperAdmin's decision on its own draft is shown as `selfDecided` (owner N3 revised). ";
const DECISION_REFUSALS =
  'Requires `Idempotency-Key`. 404 NOT_FOUND unless a plant-rule version in your scope; ' +
  "403 FORBIDDEN_ROLE unless an approver of the rule's kind (month close, reconciliation deadlines, coverage gate, tolerance: " +
  'production_accountant or manager_approver; OEE rules, RCA triggers, work reminders: manager_approver); ' +
  '403 TENANT_SCOPE_REQUIRED (plant-wide version); 409 INVALID_TRANSITION when not proposed. ';

/**
 * Plant rules (D-P6-1, C01): month close, reconciliation deadlines, coverage gate, tolerance and coding gates, OEE
 * rules, RCA triggers and work reminders. Each rule has its own draft route; the versions are read and decided here. A draft is in
 * force only once a second person approves it (a SuperAdmin may approve its own, marked `selfDecided`).
 */
@ApiTags('v2 · Plant rules')
@ApiBearerAuth()
@UseGuards(TenantQueryParamGuard)
@Controller({ path: 'policy-versions', version: '2' })
export class PolicyVersionsV2Controller {
  constructor(
    private readonly queries: PolicyVersionsQueryService,
    private readonly decisions: PolicyDecisionsService,
  ) {}

  @Get()
  @ApiOperation({
    summary:
      'Versions of one plant rule (drafts, approved, rejected), newest first; keyset on createdAt, id',
  })
  list(
    @Ctx() ctx: RequestContext,
    @Query() query: PolicyVersionListQueryDto,
  ): Promise<ListResponse<PolicyVersionV2View>> {
    return this.queries.list(ctx, query);
  }

  @Get('current')
  @ApiOperation({
    summary:
      'The approved version of a plant rule in force now for the plant or a unit (its own, else the plant’s), and the drafts prepared from it',
    description:
      '`inForce` is null while no version was ever approved. 422 PLANT_WIDE_POLICY for a unit of a plant-wide rule ' +
      '(month close, reconciliation deadlines); 422 INVALID_REFERENCE for a unit not of the plant.',
  })
  current(
    @Ctx() ctx: RequestContext,
    @Query() query: PolicyCurrentQueryDto,
  ): Promise<PolicyCurrentV2View> {
    return this.queries.current(ctx, query);
  }

  @Get(':id')
  @ApiOperation({
    summary:
      'One plant-rule version; foreign, out-of-scope or other-kind ids are 404',
  })
  get(
    @Ctx() ctx: RequestContext,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<PolicyVersionV2View> {
    return this.queries.get(ctx, id);
  }

  @Post(':id/approve')
  @HttpCode(HttpStatus.OK)
  @Idempotent()
  @Roles(...ALL_PLANT_RULE_APPROVERS)
  @ApiOperation({
    summary:
      'Approve a plant-rule draft: in force from now (or its commissioning backdate); the previous approved version of the scope ends there',
    description:
      INDEPENDENCE +
      SELF_DECISION +
      DECISION_REFUSALS +
      '403 SEPARATION_OF_DUTIES for the author of an uncertainty budget the tolerance draft cites, unless SuperAdmin (SME E4). ' +
      '409 STALE_DRAFT when the version it was prepared from is no longer in force. A draft with a commissioning ' +
      'backdate takes effect at its requestedEffectiveFrom; the checks are repeated now: 409 BACKDATE_REWRITES_HISTORY, ' +
      '409 BACKDATE_OVERLAPS_CALCULATION (details.periods).',
  })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  async approve(
    @Ctx() ctx: RequestContext,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: AdjustmentApproveDto,
  ): Promise<PolicyVersionV2View> {
    return toPolicyVersionView(
      await this.decisions.approve(ctx, id, body.reason),
    );
  }

  @Post(':id/reject')
  @HttpCode(HttpStatus.OK)
  @Idempotent()
  @Roles(...ALL_PLANT_RULE_APPROVERS)
  @ApiOperation({
    summary:
      'Reject a plant-rule draft with a reason; the version in force stays and the draft never comes into force',
    description: INDEPENDENCE + SELF_DECISION + DECISION_REFUSALS,
  })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  async reject(
    @Ctx() ctx: RequestContext,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: PolicyVersionRejectDto,
  ): Promise<PolicyVersionV2View> {
    return toPolicyVersionView(
      await this.decisions.reject(ctx, id, body.reason),
    );
  }
}
