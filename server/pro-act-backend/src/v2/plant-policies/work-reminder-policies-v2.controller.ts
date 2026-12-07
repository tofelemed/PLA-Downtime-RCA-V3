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
import { WORK_REMINDER_WRITERS } from '../../policies/plant-policy-roles';
import { PolicyDraftsService } from '../../policies/policy-drafts.service';
import { TenantQueryParamGuard } from '../common/tenant-query-param.guard';
import {
  PolicyVersionV2View,
  toPolicyVersionView,
} from './policy-versions-v2.view';
import {
  editableWorkReminders,
  WorkReminderPolicyCreateDto,
} from './work-reminder-policies-v2.dto';

/**
 * Drafts of the plant's work and downtime reminder timings (decision 26, C08): a versioned plant rule, so each
 * plant sets its own and a second person signs it off (03 R1). Every timing is sent (03 R9).
 */
@ApiTags('v2 · Plant rules')
@ApiBearerAuth()
@UseGuards(TenantQueryParamGuard)
@Controller({ version: '2' })
export class WorkReminderPoliciesV2Controller {
  constructor(private readonly drafts: PolicyDraftsService) {}

  @Post('work-reminder-policies')
  @HttpCode(HttpStatus.CREATED)
  @Idempotent()
  @Roles(...WORK_REMINDER_WRITERS)
  @ApiOperation({
    summary:
      'Draft the plant’s work reminders: due-soon lead and overdue escalation of RCA actions and tasks, uncoded-stop and long-stop hours',
    description:
      'Requires `Idempotency-Key`. Answers 201 with a proposed version: nothing changes until a manager_approver ' +
      'approves it through POST /v2/policy-versions/{id}/approve (a SuperAdmin may approve its own). 403 FORBIDDEN_ROLE ' +
      'unless TenantAdmin or manager_approver; 403 TENANT_SCOPE_REQUIRED without a plant-wide grant; 422 INVALID_POLICY ' +
      'when an escalation does not come after its first reminder; 422 INVALID_EFFECTIVE_FROM / BACKDATE_REASON_REQUIRED ' +
      '(commissioning backdate). The reminder sweep skips a plant with no approved version.',
  })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  async workReminders(
    @Ctx() ctx: RequestContext,
    @Body() body: WorkReminderPolicyCreateDto,
  ): Promise<PolicyVersionV2View> {
    const fields = editableWorkReminders(body);
    const row = await this.drafts.draft(
      ctx,
      'work_reminders',
      body,
      () => fields,
    );
    return toPolicyVersionView(row);
  }
}
