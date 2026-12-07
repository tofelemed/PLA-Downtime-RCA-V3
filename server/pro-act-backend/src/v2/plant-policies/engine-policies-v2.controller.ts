import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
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
import {
  OEE_RCA_RULE_ROLES,
  PLANT_RULE_WRITERS,
} from '../../policies/plant-policy-roles';
import { PolicyDraftsService } from '../../policies/policy-drafts.service';
import { TenantQueryParamGuard } from '../common/tenant-query-param.guard';
import {
  draftOeeCore,
  draftTolerance,
  editableOeeCore,
  editableTolerance,
  OeeCoreCreateDto,
  ToleranceCreateDto,
} from './engine-policies-v2.dto';
import {
  PolicyVersionV2View,
  toPolicyVersionView,
} from './policy-versions-v2.view';

const DRAFT =
  'Requires `Idempotency-Key`. Answers 201 with a proposed version of the plant, or of one unit (`unitId`): nothing ' +
  'changes until another approver approves it through POST /v2/policy-versions/{id}/approve (a SuperAdmin may approve ' +
  'its own, shown as `selfDecided`). 403 TENANT_SCOPE_REQUIRED for a plant-wide version without a plant-wide grant; ' +
  '422 INVALID_REFERENCE for a unit not of the plant; 422 INVALID_POLICY when the rule parser refuses the body; ' +
  '422 INVALID_EFFECTIVE_FROM / BACKDATE_REASON_REQUIRED (commissioning backdate; the overlap checks run at approval).';

/**
 * Drafts of the engine rules (C01, decision 25): tolerance with its coding gates and bridge limits, and the OEE core
 * rules. Every editable field is sent, so the plant makes an explicit choice (03 R9); the rest of the version in
 * force is carried over.
 */
@ApiTags('v2 · Plant rules')
@ApiBearerAuth()
@UseGuards(TenantQueryParamGuard)
@Controller({ version: '2' })
export class EnginePoliciesV2Controller {
  constructor(private readonly drafts: PolicyDraftsService) {}

  @Post('reconciliation-tolerance-policies')
  @HttpCode(HttpStatus.CREATED)
  @Idempotent()
  @Roles(...PLANT_RULE_WRITERS)
  @ApiOperation({
    summary:
      'Draft the tolerance and coding gates: tolerance mode and value, shift and day coding gates, bridge limits',
    description:
      `${DRAFT} 403 FORBIDDEN_ROLE unless production_accountant or manager_approver (on the unit for a unit version). ` +
      'Reversible kinds and the uncertainty budgets are carried over; a mode other than `absolute` drops the ' +
      'tolerance’s budget, and `bridgeLimits.absolute: null` drops the bridge-limit budget.',
  })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  async tolerance(
    @Ctx() ctx: RequestContext,
    @Body() body: ToleranceCreateDto,
  ): Promise<PolicyVersionV2View> {
    const fields = editableTolerance(body);
    const row = await this.drafts.draft(
      ctx,
      'reconciliation_tolerance',
      body,
      (base) => draftTolerance(base, fields),
    );
    return toPolicyVersionView(row);
  }

  @Post('oee-core-policies')
  @HttpCode(HttpStatus.CREATED)
  @Idempotent()
  @Roles(...OEE_RCA_RULE_ROLES)
  @ApiOperation({
    summary:
      'Draft the OEE core rules: planned stops inside the schedule, derate component and overlap allocation',
    description:
      `${DRAFT} 403 FORBIDDEN_ROLE unless manager_approver (on the unit for a unit version). Micro-stops, stop ` +
      'events, transition allowance and the ledger view are carried over from the version in force.',
  })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  async oeeCore(
    @Ctx() ctx: RequestContext,
    @Body() body: OeeCoreCreateDto,
  ): Promise<PolicyVersionV2View> {
    const fields = editableOeeCore(body);
    const row = await this.drafts.draft(ctx, 'oee_policy', body, (base) =>
      draftOeeCore(base, fields),
    );
    return toPolicyVersionView(row);
  }
}
