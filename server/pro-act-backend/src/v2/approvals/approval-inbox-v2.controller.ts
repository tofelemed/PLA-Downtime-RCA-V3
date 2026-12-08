import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Ctx } from '../../common/context/ctx.decorator';
import { RequestContext } from '../../common/context/request-context';
import { TenantQueryParamGuard } from '../common/tenant-query-param.guard';
import { ApprovalInboxService } from './approval-inbox.service';
import {
  ApprovalChangesView,
  ApprovalInboxCountQueryDto,
  ApprovalInboxCountView,
  ApprovalInboxQueryDto,
  ApprovalInboxView,
  ApprovalItemView,
} from './approval-inbox-v2.dto';
@ApiTags('v2 · Approvals')
@ApiBearerAuth()
@UseGuards(TenantQueryParamGuard)
@Controller({ path: 'approval-inbox', version: '2' })
export class ApprovalInboxV2Controller {
  constructor(private readonly inbox: ApprovalInboxService) {}
  @Get()
  @ApiOperation({
    summary:
      'Pending records for the caller’s approval roles and record scopes, oldest first. Read-only; decisions use existing domain commands.',
  })
  @ApiOkResponse({ type: ApprovalInboxView })
  list(
    @Ctx() context: RequestContext,
    @Query() query: ApprovalInboxQueryDto,
  ): Promise<ApprovalInboxView> {
    return this.inbox.list(context, query);
  }
  @Get('count')
  @ApiOperation({
    summary:
      'How many records are pending the caller’s approval (the header badge): the list’s role, scope and decidable rules, counted in one aggregate read.',
  })
  @ApiOkResponse({ type: ApprovalInboxCountView })
  count(
    @Ctx() context: RequestContext,
    @Query() query: ApprovalInboxCountQueryDto,
  ): Promise<ApprovalInboxCountView> {
    return this.inbox.count(context, query);
  }
  @Get(':kind/:id')
  @ApiOperation({
    summary:
      'One record of the inbox (approval detail): while pending, the same role, scope and separation-of-duties actions as the list; once decided or withdrawn, its outcome and no actions, under the same role and scope; 404 outside the caller’s approval scope or when it is neither.',
  })
  @ApiOkResponse({ type: ApprovalItemView })
  get(
    @Ctx() context: RequestContext,
    @Param('kind') kind: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<ApprovalItemView> {
    return this.inbox.get(context, kind, id);
  }
  @Get(':kind/:id/changes')
  @ApiOperation({
    summary:
      'What exactly needs approval: each field of the pending record against its approved / effective predecessor (or its full content without one). Read-only; same 404 / 400 as the record read.',
  })
  @ApiOkResponse({ type: ApprovalChangesView })
  changes(
    @Ctx() context: RequestContext,
    @Param('kind') kind: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<ApprovalChangesView> {
    return this.inbox.changesOf(context, kind, id);
  }
}
