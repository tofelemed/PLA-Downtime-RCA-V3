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
import { CadenceRequestsService } from '../../cadence/cadence-requests.service';
import { Ctx } from '../../common/context/ctx.decorator';
import { RequestContext } from '../../common/context/request-context';
import { Idempotent } from '../../common/idempotency/idempotent.decorator';
import { ListResponse } from '../common/response';
import { TenantQueryParamGuard } from '../common/tenant-query-param.guard';
import {
  LOSS_ACCOUNTING_APPROVERS,
  LOSS_ACCOUNTING_WRITERS,
} from '../loss-accounting/loss-accounting-roles';
import {
  ApproveUnitCadenceV2Dto,
  CreateUnitCadenceV2Dto,
  RejectUnitCadenceV2Dto,
  UnitCadenceListQueryDto,
} from './unit-period-grains-v2.dto';
import {
  UnitCadenceRequestV2View,
  UnitPeriodGrainV2View,
} from './unit-period-grains-v2.view';

const SUPER_ADMIN_NOTE =
  'SuperAdmin bypasses independence checks; it may perform every stage itself. Required data and workflow states still apply. ';
const GUARDS_NOTE =
  '409 CADENCE_REQUEST_PENDING (the unit has an open request); 422 CADENCE_SAME_GRAIN / CADENCE_OVERLAP / CADENCE_UNTIL_BEFORE_FROM; ' +
  '422 WINDOW_TOO_LARGE (more than PERIOD_MATERIALIZE_MAX_DAYS days); 422 DAY_CADENCE_NEEDS_DECLARED (a day row needs the declared basis on every date); ' +
  '422 CADENCE_DAY_APPROVED (details.dates, details.blockers: an approved revision, an approved or proposed actuals adjustment or an open data hold).';

/**
 * The per-unit PLA cadence (P4 4.2a, D-P4-2): from a date a unit's periods are built per shift or per production
 * day. Requests are two-person: a loss accounting writer on the unit requests, another approver decides.
 */
@ApiTags('v2 · Production periods')
@ApiBearerAuth()
@UseGuards(TenantQueryParamGuard)
@Controller({ path: 'unit-period-grains', version: '2' })
export class UnitPeriodGrainsV2Controller {
  constructor(private readonly requests: CadenceRequestsService) {}

  @Get()
  @ApiOperation({
    summary:
      'Cadence rows the caller sees, newest first date first; keyset on fromDate, createdAt, id',
  })
  list(
    @Ctx() ctx: RequestContext,
    @Query() query: UnitCadenceListQueryDto,
  ): Promise<ListResponse<UnitPeriodGrainV2View>> {
    return this.requests.list(ctx, query);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Idempotent()
  @Roles(...LOSS_ACCOUNTING_WRITERS)
  @ApiOperation({
    summary:
      'Request shift or production-day periods for a unit from a date (with untilDate, the grain in force there returns); applies once approved',
    description:
      'Requires `Idempotency-Key`. 403 FORBIDDEN_ROLE unless a loss accounting writer on the unit; 422 INVALID_REFERENCE (unitId, reviewItemId); ' +
      GUARDS_NOTE +
      ' The response carries the rebuild preview (current periods and open revisions in the range).',
  })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  request(
    @Ctx() ctx: RequestContext,
    @Body() body: CreateUnitCadenceV2Dto,
  ): Promise<UnitCadenceRequestV2View> {
    return this.requests.request(ctx, body);
  }

  @Post('requests/:requestId/approve')
  @HttpCode(HttpStatus.OK)
  @Idempotent()
  @Roles(...LOSS_ACCOUNTING_APPROVERS)
  @ApiOperation({
    summary:
      'Approve a cadence request (another approver than the author): its rows come in force, an older approved row of the same date is superseded',
    description:
      SUPER_ADMIN_NOTE +
      'Requires `Idempotency-Key`. 403 FORBIDDEN_ROLE / SEPARATION_OF_DUTIES; 404 for a foreign or out-of-scope request; 409 INVALID_TRANSITION when not proposed; ' +
      'the guards are repeated: 422 WINDOW_TOO_LARGE / DAY_CADENCE_NEEDS_DECLARED / CADENCE_DAY_APPROVED.',
  })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  approve(
    @Ctx() ctx: RequestContext,
    @Param('requestId', new ParseUUIDPipe()) requestId: string,
    @Body() body: ApproveUnitCadenceV2Dto,
  ): Promise<UnitCadenceRequestV2View> {
    return this.requests.approve(ctx, requestId, body.reason);
  }

  @Post('requests/:requestId/reject')
  @HttpCode(HttpStatus.OK)
  @Idempotent()
  @Roles(...LOSS_ACCOUNTING_APPROVERS)
  @ApiOperation({
    summary:
      'Reject a cadence request with a reason (another approver than the author); the cadence in force stays',
    description:
      SUPER_ADMIN_NOTE +
      'Requires `Idempotency-Key`. 403 FORBIDDEN_ROLE / SEPARATION_OF_DUTIES; 404; 409 INVALID_TRANSITION when not proposed.',
  })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  reject(
    @Ctx() ctx: RequestContext,
    @Param('requestId', new ParseUUIDPipe()) requestId: string,
    @Body() body: RejectUnitCadenceV2Dto,
  ): Promise<UnitCadenceRequestV2View> {
    return this.requests.reject(ctx, requestId, body.reason);
  }
}
