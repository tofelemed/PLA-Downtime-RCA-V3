import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CodeLibraryModule } from '../../code-library/code-library.module';
import { ImpactCode } from '../../impact-code/impact-code.entity';
import { ProductionEvent } from '../../production-event/production-event.entity';
import { ProductionEventModule } from '../../production-event/production-event.module';
import { ProductionPlan } from '../../production-plan/production-plan.entity';
import { ReasonCode } from '../../reason-code/reason-code.entity';
import { RulesModule } from '../../rules/rules.module';
import { EventIngestService } from './event-ingest.service';
import { MasterDataCodeResolverService } from './master-data-code-resolver.service';

/**
 * The source-neutral event-ingest path (P3 3.1): code resolution and the store of source events. The MQTT gateway
 * handlers import this module (the PI frame mapping went in P8 8.1d).
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      ProductionEvent,
      ProductionPlan,
      ReasonCode,
      ImpactCode,
    ]),
    ProductionEventModule,
    CodeLibraryModule,
    // active `coding_default` rules applied to created source events (plan 3.8)
    RulesModule,
  ],
  providers: [EventIngestService, MasterDataCodeResolverService],
  exports: [EventIngestService, MasterDataCodeResolverService],
})
export class IntakeEventsModule {}
