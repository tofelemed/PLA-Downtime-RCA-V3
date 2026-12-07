import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PeriodsModule } from '../periods/periods.module';
import { CadenceRequestsService } from './cadence-requests.service';
import { UnitPeriodGrain } from './entities/unit-period-grain.entity';

/** Per-unit PLA cadence (P4): the approved rows and their two-person requests. */
@Module({
  imports: [TypeOrmModule.forFeature([UnitPeriodGrain]), PeriodsModule],
  providers: [CadenceRequestsService],
  exports: [CadenceRequestsService],
})
export class CadenceModule {}
