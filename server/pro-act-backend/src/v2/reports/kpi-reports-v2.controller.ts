import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiExtraModels,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  getSchemaPath,
} from '@nestjs/swagger';
import { Ctx } from '../../common/context/ctx.decorator';
import { RequestContext } from '../../common/context/request-context';
import { AnalyticsResponse } from '../common/response';
import { TenantQueryParamGuard } from '../common/tenant-query-param.guard';
import {
  DowntimeBundleQueryDto,
  DowntimeReportQueryDto,
  OeeReportQueryDto,
  ReliabilityReportQueryDto,
} from './kpi-reports-v2.dto';
import { KpiReportsV2Service } from './kpi-reports-v2.service';
import {
  DowntimeBundleView,
  DowntimeGroupView,
  DowntimeReportView,
  OeeReportView,
  ReliabilityReportView,
} from './kpi-reports-v2.view';
import { ApiPlantClockResponses } from '../common/plant-clock-responses';
import { StarvationAtOriginView } from './starvation-origin';

const SCOPE_NOTE =
  'Reads stored KPI terms of the shown runs (approved revision, else the open draft — provisional); never ' +
  'computes on read. unitIds must be units of the tenant and the caller’s scope (422 INVALID_REFERENCE); ' +
  'omitted, a unit-limited caller gets its own units only. Window ≤ 400 days by period start.';
/** D-P7-9 / OD9 (7.7d): derived starvation in the downtime read models. */
const STARVATION_NOTE =
  'Time a unit stood because an upstream unit stopped (derived from the flow map, class external) is a group of its ' +
  'own in the reason, impact and asset breakdowns: key null with `origin` (upstream unit id and code, `ongoing` while ' +
  'that stop is open), never "Not coded"; every other group has `origin: null`. When the scope holds the upstream ' +
  'unit too, the summary downtime_total and downtime_external count those seconds once, at the upstream stop, and ' +
  '`starvationAtOrigin` lists them per upstream unit (empty otherwise).';

const arrayOf = (model: new () => object) => ({
  type: 'array',
  items: { $ref: getSchemaPath(model) },
});
/**
 * P7 review part 2 M5: the downtime answers' envelope, abbreviated to the breakdown groups and the OD9 rows (Swagger
 * classes), so the OpenAPI snapshot sees the 7.7d `origin` and `starvationAtOrigin` fields.
 */
const downtimeResponse = (data: Record<string, object>) => ({
  description:
    'AnalyticsResponse envelope, abbreviated: only the breakdown groups and `starvationAtOrigin` are described here; the other fields are in the operation description.',
  schema: {
    type: 'object',
    properties: { data: { type: 'object', properties: data } },
  },
});

/** KPI reports of plan 2.7 (KPI01–KPI08, AN03, API03): OEE, downtime and reliability read models. */
@ApiExtraModels(DowntimeGroupView, StarvationAtOriginView)
@ApiPlantClockResponses()
@ApiTags('v2 · KPI reports')
@ApiBearerAuth()
@UseGuards(TenantQueryParamGuard)
@Controller({ path: 'reports', version: '2' })
export class KpiReportsV2Controller {
  constructor(private readonly reports: KpiReportsV2Service) {}

  @Get('oee')
  @ApiOperation({
    summary:
      'Operational (ISO 22400) or reconciled (GE PLA, labelled) OEE per site-local group: Σ numerators / Σ denominators',
    description: SCOPE_NOTE,
  })
  oee(
    @Ctx() ctx: RequestContext,
    @Query() query: OeeReportQueryDto,
  ): Promise<AnalyticsResponse<OeeReportView>> {
    return this.reports.oee(ctx, query);
  }

  @Get('downtime')
  @ApiOperation({
    summary:
      'Downtime seconds or stop frequency by reason, reason level 1, impact, OEE component, asset, shift, crew or time',
    description:
      `${SCOPE_NOTE} ${STARVATION_NOTE}` +
      ' 422 POLICY_NOT_APPROVED (details.kind) when no approved OEE / tolerance policy is in force.',
  })
  @ApiOkResponse(
    downtimeResponse({
      groups: arrayOf(DowntimeGroupView),
      starvationAtOrigin: arrayOf(StarvationAtOriginView),
    }),
  )
  downtime(
    @Ctx() ctx: RequestContext,
    @Query() query: DowntimeReportQueryDto,
  ): Promise<AnalyticsResponse<DowntimeReportView>> {
    return this.reports.downtime(ctx, query);
  }

  @Get('downtime-bundle')
  @ApiOperation({
    summary:
      'Several downtime breakdowns (views) from one run selection, window and unit set (T24)',
    description:
      `${SCOPE_NOTE} Each views token is <groupBy>[:duration|frequency][:<scheduleClass>]; every view ` +
      'equals `/reports/downtime` with that groupBy, metric and scheduleClass (no reason drill: use ' +
      '`/reports/downtime` with parentReasonId). The period summary and calculationRunIds are shared. ' +
      STARVATION_NOTE +
      ' 422 POLICY_NOT_APPROVED (details.kind) when no approved OEE / tolerance policy is in force.',
  })
  @ApiOkResponse(
    downtimeResponse({
      starvationAtOrigin: arrayOf(StarvationAtOriginView),
      views: {
        type: 'array',
        items: {
          type: 'object',
          properties: { groups: arrayOf(DowntimeGroupView) },
        },
      },
    }),
  )
  downtimeBundle(
    @Ctx() ctx: RequestContext,
    @Query() query: DowntimeBundleQueryDto,
  ): Promise<AnalyticsResponse<DowntimeBundleView>> {
    return this.reports.downtimeBundle(ctx, query);
  }

  @Get('reliability')
  @ApiOperation({
    summary:
      'MTBF, mean downtime to restore and MTTR (repair evidence only) per unit and asset (D13 failure definition)',
    description: `${SCOPE_NOTE} assetIds must be assets of the tenant on those units (422 INVALID_REFERENCE).`,
  })
  reliability(
    @Ctx() ctx: RequestContext,
    @Query() query: ReliabilityReportQueryDto,
  ): Promise<AnalyticsResponse<ReliabilityReportView>> {
    return this.reports.reliability(ctx, query);
  }
}
