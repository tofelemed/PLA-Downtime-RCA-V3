import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PeriodsModule } from '../periods/periods.module';
import { CadenceRebuildJobsService } from './cadence-rebuild-jobs.service';
import { CadenceRebuildProcessor } from './cadence-rebuild.processor';
import { CadenceRequestsService } from './cadence-requests.service';
import { CadenceRebuildJob } from './entities/cadence-rebuild-job.entity';
import { UnitPeriodGrain } from './entities/unit-period-grain.entity';

/** Per-unit PLA cadence (P4): the approved rows, their two-person requests and the large approvals' rebuild jobs. */
@Module({
  imports: [
    TypeOrmModule.forFeature([UnitPeriodGrain, CadenceRebuildJob]),
    PeriodsModule,
  ],
  providers: [
    CadenceRequestsService,
    CadenceRebuildJobsService,
    CadenceRebuildProcessor,
  ],
  exports: [CadenceRequestsService, CadenceRebuildJobsService],
})
export class CadenceModule {}
