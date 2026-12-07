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
import { PLANT_RULE_WRITERS } from '../../policies/plant-policy-roles';
import { PolicyDraftsService } from '../../policies/policy-drafts.service';
import { TenantQueryParamGuard } from '../common/tenant-query-param.guard';
import {
  PolicyVersionV2View,
  toPolicyVersionView,
} from './policy-versions-v2.view';
import {
  CoverageGatePolicyCreateDto,
  editableCoverageGate,
  editableMonthClose,
  editableSla,
  MonthClosePolicyCreateDto,
  ReconciliationSlaPolicyCreateDto,
} from './workflow-policies-v2.dto';

const DRAFT =
  'Requires `Idempotency-Key`. Answers 201 with a proposed version: nothing changes until another approver approves it ' +
  'through POST /v2/policy-versions/{id}/approve (a SuperAdmin may approve its own). 403 FORBIDDEN_ROLE unless ' +
  'production_accountant or manager_approver; 403 TENANT_SCOPE_REQUIRED for a plant-wide version without a plant-wide grant; ' +
  '422 INVALID_POLICY when the rule parser refuses the body; 422 INVALID_EFFECTIVE_FROM / BACKDATE_REASON_REQUIRED ' +
  '(commissioning backdate; the overlap checks run at approval).';

/**
 * Drafts of the plant's workflow rules (C01): month close (SME R1 / R4), reconciliation deadlines (SME R3 / R6) and
 * the coverage gate (ACT05). Every editable field is sent, so the plant makes an explicit choice (03 R9).
 */
@ApiTags('v2 · Plant rules')
@ApiBearerAuth()
@UseGuards(TenantQueryParamGuard)
@Controller({ version: '2' })
export class WorkflowPoliciesV2Controller {
  constructor(private readonly drafts: PolicyDraftsService) {}

  @Post('month-close-policies')
  @HttpCode(HttpStatus.CREATED)
  @Idempotent()
  @Roles(...PLANT_RULE_WRITERS)
  @ApiOperation({
    summary:
      'Draft the plant’s month close: working-day deadlines, open-proposal block, certified days and materiality routing',
    description: `${DRAFT} The month calendar and weekend are Plant settings, not part of this rule (a weekendDays field is refused, 400).`,
  })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  async monthClose(
    @Ctx() ctx: RequestContext,
    @Body() body: MonthClosePolicyCreateDto,
  ): Promise<PolicyVersionV2View> {
    const fields = editableMonthClose(body);
    const row = await this.drafts.draft(ctx, 'month_close', body, () => fields);
    return toPolicyVersionView(row);
  }

  @Post('reconciliation-sla-policies')
  @HttpCode(HttpStatus.CREATED)
  @Idempotent()
  @Roles(...PLANT_RULE_WRITERS)
  @ApiOperation({
    summary:
      'Draft the plant’s reconciliation deadlines: submit, approve and resubmit hours, escalation levels and rejection escalation',
    description: DRAFT,
  })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  async reconciliationSla(
    @Ctx() ctx: RequestContext,
    @Body() body: ReconciliationSlaPolicyCreateDto,
  ): Promise<PolicyVersionV2View> {
    const fields = editableSla(body);
    const row = await this.drafts.draft(
      ctx,
      'reconciliation_sla',
      body,
      () => fields,
    );
    return toPolicyVersionView(row);
  }

  @Post('coverage-gate-policies')
  @HttpCode(HttpStatus.CREATED)
  @Idempotent()
  @Roles(...PLANT_RULE_WRITERS)
  @ApiOperation({
    summary:
      'Draft the coverage gate of the plant, or of one unit (`unitId`): required measurement coverage and its estimate rules',
    description: `${DRAFT} 422 INVALID_REFERENCE for a unit not of the plant; 403 FORBIDDEN_ROLE without a writer role on the unit.`,
  })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  async coverageGate(
    @Ctx() ctx: RequestContext,
    @Body() body: CoverageGatePolicyCreateDto,
  ): Promise<PolicyVersionV2View> {
    const fields = editableCoverageGate(body);
    const row = await this.drafts.draft(
      ctx,
      'coverage_gate',
      body,
      () => fields,
    );
    return toPolicyVersionView(row);
  }
}
