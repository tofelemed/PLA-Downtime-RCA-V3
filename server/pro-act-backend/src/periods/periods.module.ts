import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CalendarModule } from '../calendar/calendar.module';
import { OutboxModule } from '../common/outbox/outbox.module';
import { SignalsModule } from '../signals/signals.module';
import { AccountingPoliciesService } from './accounting-policies.service';
import { ActualsAdjustmentsService } from './actuals-adjustments.service';
import { ActualsInputsLoader } from './actuals-inputs.loader';
import { ActualsJobsService } from './actuals-jobs.service';
import { ActualsRunnerService } from './actuals-runner.service';
import { ActualsProcessor } from './actuals.processor';
import { AccountingPolicy } from './entities/accounting-policy.entity';
import { ActualsAdjustment } from './entities/actuals-adjustment.entity';
import { ActualsJob } from './entities/actuals-job.entity';
import { ActualsResult } from './entities/actuals-result.entity';
import { ActualsRun } from './entities/actuals-run.entity';
import { ExternalProductionReport } from './entities/external-production-report.entity';
import { PeriodProductSlice } from './entities/period-product-slice.entity';
import { PeriodSignalSummary } from './entities/period-signal-summary.entity';
import { ProductionPeriod } from './entities/production-period.entity';
import { BaselineRecalcConsumer } from './baseline-recalc.consumer';
import { ExternalReportsService } from './external-reports.service';
import { SourceStatusMapping } from './entities/source-status-mapping.entity';
import { SourceStatusMappingsService } from './source-status-mappings.service';
import { PeriodMaterializerService } from './period-materializer.service';
import { PeriodRebuildService } from './period-rebuild.service';
import { PeriodRecalcConsumer } from './period-recalc.consumer';
import { PeriodRecomputePort } from './period-recompute.port';
import { PeriodRestatementPort } from './period-restatement.port';
import { PeriodSweepJob } from './period-sweep.job';
import { PeriodsService } from './periods.service';
import { SignalSummaryBackfillJob } from './signal-summary-backfill.job';
import { SliceResolverService } from './slice-resolver.service';

/**
 * Production periods and actuals results of plan 2.4 (ACT01–ACT08, §3.1): period materialization with
 * product slices, the actuals runner (1.7 engine + D05 authority), governed adjustments, external
 * daily-production reports, recalculation triggers (outbox / inbox) and the leased actuals jobs.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      AccountingPolicy,
      ProductionPeriod,
      PeriodProductSlice,
      PeriodSignalSummary,
      ActualsRun,
      ActualsResult,
      ActualsAdjustment,
      ExternalProductionReport,
      SourceStatusMapping,
      ActualsJob,
    ]),
    OutboxModule,
    SignalsModule,
    CalendarModule,
  ],
  providers: [
    AccountingPoliciesService,
    SliceResolverService,
    PeriodMaterializerService,
    PeriodRebuildService,
    ActualsInputsLoader,
    ActualsRunnerService,
    ExternalReportsService,
    SourceStatusMappingsService,
    ActualsJobsService,
    ActualsAdjustmentsService,
    PeriodsService,
    PeriodRecalcConsumer,
    BaselineRecalcConsumer,
    ActualsProcessor,
    PeriodSweepJob,
    SignalSummaryBackfillJob,
    PeriodRecomputePort,
    PeriodRestatementPort,
  ],
  exports: [
    PeriodRecomputePort,
    PeriodRestatementPort,
    SliceResolverService,
    PeriodsService,
    ActualsRunnerService,
    ActualsJobsService,
    ActualsAdjustmentsService,
    ExternalReportsService,
    SourceStatusMappingsService,
    PeriodMaterializerService,
    PeriodRebuildService,
    AccountingPoliciesService,
  ],
})
export class PeriodsModule {}
