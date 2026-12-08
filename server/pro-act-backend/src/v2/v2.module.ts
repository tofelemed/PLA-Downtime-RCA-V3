import { Module } from '@nestjs/common';
import { RcaCaseModule } from '../rca-case/rca-case.module';
import { RcaKnowledgeModule } from '../rca-knowledge-base/rca-knowledge.module';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProductionEvent } from '../production-event/production-event.entity';
import { ProductionEventModule } from '../production-event/production-event.module';
import { Asset } from '../asset/asset.entity';
import { ProductionPlan } from '../production-plan/production-plan.entity';
import { ReasonCode } from '../reason-code/reason-code.entity';
import { Unit } from '../unit/unit.entity';
import { Product } from '../product/product.entity';
import { EventCoding } from '../production-event/revisions/event-coding.entity';
import { EventReviewItem } from '../production-event/revisions/event-review-item.entity';
import { EventRevision } from '../production-event/revisions/event-revision.entity';
import { AttributeMappingVersion } from '../attribute-mapping/attribute-mapping-version.entity';
import { AttributeMappingModule } from '../attribute-mapping/attribute-mapping.module';
import { CodeLibraryModule } from '../code-library/code-library.module';
import { SourceMapping } from '../source-mapping/source-mapping.entity';
import { SourceMappingModule } from '../source-mapping/source-mapping.module';
import { EventRelation } from '../event-operations/event-relation.entity';
import { EventOperationsModule } from '../event-operations/event-operations.module';
import { IntakeModule } from '../intake/intake.module';
import { IngestionException } from '../intake/entities/ingestion-exception.entity';
import { IngestionJobTransition } from '../intake/entities/ingestion-job-transition.entity';
import { IngestionJob } from '../intake/entities/ingestion-job.entity';
import { IntegrationConnection } from '../intake/entities/integration-connection.entity';
import { ReplayRun } from '../intake/entities/replay-run.entity';
import { CodeAliasesModule } from '../intake/adapters/mqtt/gateway/codes/code-aliases.module';
import { GATEWAY_HEALTH_ENTITIES } from './intake/gateway-health-v2.service';
import { Signal } from '../signals/entities/signal.entity';
import { SignalsModule } from '../signals/signals.module';
import { CalendarModule } from '../calendar/calendar.module';
import { CalendarVersion } from '../calendar/entities/calendar-version.entity';
import { CrewRotation } from '../calendar/entities/crew-rotation.entity';
import { Crew } from '../calendar/entities/crew.entity';
import { ShiftInstance } from '../calendar/entities/shift-instance.entity';
import { Site } from '../calendar/entities/site.entity';
import { ProductionProfile } from '../profiles/entities/production-profile.entity';
import { UnitProductRate } from '../profiles/entities/unit-product-rate.entity';
import { ValuationRate } from '../profiles/entities/valuation-rate.entity';
import { ProfilesModule } from '../profiles/profiles.module';
import { GradeTransitionStandard } from '../profiles/entities/transition-standard.entity';
import { PlanPeriod } from '../plans/entities/plan-period.entity';
import { PlanScenario } from '../plans/entities/plan-scenario.entity';
import { PlanVersion } from '../plans/entities/plan-version.entity';
import { PlansModule } from '../plans/plans.module';
import { ProductionPeriod } from '../periods/entities/production-period.entity';
import { PeriodsModule } from '../periods/periods.module';
import { CadenceModule } from '../cadence/cadence.module';
import { AccountingModule } from '../accounting/accounting.module';
import { CalculationRun } from '../accounting/entities/calculation-run.entity';
import { AccountingPolicy } from '../periods/entities/accounting-policy.entity';
import { ReconciliationModule } from '../reconciliation/reconciliation.module';
import { QualityDispositionsModule } from '../quality-dispositions/quality-dispositions.module';
import { UncertaintyModule } from '../uncertainty/uncertainty.module';
import { PlantModelModule } from '../plant-model/plant-model.module';
import { PoliciesModule } from '../policies/policies.module';
import { ExportsModule } from '../exports/exports.module';
import { ValuationModule } from '../valuation/valuation.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { RulesModule } from '../rules/rules.module';
import { MasterDataV2Module } from './master-data/master-data-v2.module';
import { ReliabilityV2Module } from './reliability/reliability-v2.module';
import { StopEventsV2Module } from './stop-events/stop-events-v2.module';
import { CloseV2Module } from './close/close-v2.module';
import { LossStatementV2Module } from './loss-statement/loss-statement-v2.module';
import { NotificationsV2Module } from './notifications/notifications-v2.module';
import { SitesV2Module } from './sites/sites-v2.module';
import { AdministrationV2Module } from './administration/administration-v2.module';
import { V2_CONTROLLERS } from './v2-controllers';
import { V2_PROVIDERS } from './v2-providers';

/**
 * Home of every `/api/v2` resource (see CONVENTIONS.md). Kept separate from the v1 feature modules so the
 * v2 Swagger document can be generated from this module alone.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      ProductionEvent,
      Unit,
      Product,
      Asset,
      ReasonCode,
      ProductionPlan,
      EventRevision,
      EventCoding,
      EventReviewItem,
      SourceMapping,
      AttributeMappingVersion,
      EventRelation,
      IntegrationConnection,
      IngestionJob,
      IngestionJobTransition,
      IngestionException,
      ReplayRun,
      ...GATEWAY_HEALTH_ENTITIES,
      Signal,
      Site,
      CalendarVersion,
      ShiftInstance,
      Crew,
      CrewRotation,
      ProductionProfile,
      UnitProductRate,
      ValuationRate,
      GradeTransitionStandard,
      PlanVersion,
      PlanPeriod,
      PlanScenario,
      ProductionPeriod,
      CalculationRun,
      AccountingPolicy,
    ]),
    ProductionEventModule,
    CodeLibraryModule,
    SourceMappingModule,
    AttributeMappingModule,
    EventOperationsModule,
    IntakeModule,
    CodeAliasesModule,
    SignalsModule,
    CalendarModule,
    ProfilesModule,
    PlansModule,
    PeriodsModule,
    CadenceModule,
    QualityDispositionsModule,
    UncertaintyModule,
    PlantModelModule,
    AccountingModule,
    ReconciliationModule,
    ExportsModule,
    ValuationModule,
    RulesModule,
    RcaCaseModule,
    RcaKnowledgeModule,
    AdministrationV2Module,
    MasterDataV2Module,
    ReliabilityV2Module,
    StopEventsV2Module,
    CloseV2Module,
    LossStatementV2Module,
    NotificationsV2Module,
    SitesV2Module,
    NotificationsModule,
    PoliciesModule,
  ],
  controllers: V2_CONTROLLERS,
  providers: V2_PROVIDERS,
})
export class V2Module {}
