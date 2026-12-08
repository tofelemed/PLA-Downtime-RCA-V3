import { ApprovalInboxService } from './approvals/approval-inbox.service';
import { ApprovalChangesService } from './approvals/changes/approval-changes.service';
import { EQUIPMENT_READINESS_SERVICES } from './equipment-setup/readiness-providers';
import { MqttPreviewV2Service } from './intake/mqtt-preview-v2.service';
import { ProductionEventHistoryService } from './production-events/production-event-history.service';
import { EventReferencesValidator } from './production-events/event-references.validator';
import { ProductionEventsV2Service } from './production-events/production-events-v2.service';
import { ProductionEventsV2CommandService } from './production-events/production-events-v2-commands.service';
import { AttributeMappingsV2Service } from './attribute-mappings/attribute-mappings-v2.service';
import { AttributeMappingPreviewService } from './attribute-mappings/attribute-mapping-preview.service';
import { SourceMappingsV2Service } from './source-mappings/source-mappings-v2.service';
import { StopVerificationService } from './production-events/stop-verification.service';
import { ProductionEventOperationsV2Service } from './production-events/production-event-operations-v2.service';
import { GatewayHealthV2Service } from './intake/gateway-health-v2.service';
import { IntakeQueriesV2Service } from './intake/intake-queries-v2.service';
import { SignalsV2Service } from './signals/signals-v2.service';
import { CalendarsV2Service } from './calendars/calendars-v2.service';
import { CalendarInForceV2Service } from './calendars/calendar-in-force-v2.service';
import { CalendarPublishedWithV2Service } from './calendars/calendar-published-with-v2.service';
import { ProfilesV2Service } from './profiles/profiles-v2.service';
import { TransitionStandardsV2Service } from './profiles/transition-standards-v2.service';
import { PlansV2Service } from './plans/plans-v2.service';
import { PeriodAccountingV2Service } from './accounting/period-accounting-v2.service';
import { LossAttributionV2Service } from './accounting/loss-attribution-v2.service';
import { ReconciliationExceptionsService } from './reconciliation/exceptions-v2.service';
import { ReconciliationV2Service } from './reconciliation/reconciliation-v2.service';
import { LotDispositionsV2Service } from './quality-dispositions/lot-dispositions-v2.service';
import { PlantFlowV2Service } from './plant-model/plant-flow-v2.service';
import { UnitImpactRulesV2Service } from './plant-model/unit-impact-rules-v2.service';
import { UnitPlantTotalV2Service } from './units/unit-plant-total-v2.service';
import { SiteLossV2Service } from './plant-model/site-loss-v2.service';
import { UnitStreamsV2Service } from './plant-model/unit-streams-v2.service';
import { UncertaintyBudgetsV2Service } from './uncertainty/uncertainty-budgets-v2.service';
import { LossAccountingDecisionsService } from './loss-accounting/loss-accounting-decisions.service';
import { LossAccountingV2Service } from './loss-accounting/loss-accounting-v2.service';
import { SourceAuthorityDecisionsService } from './source-authority/source-authority-decisions.service';
import { SourceAuthorityV2Service } from './source-authority/source-authority-v2.service';
import { PeriodsV2Service } from './periods/periods-v2.service';
import { KpiReportsV2Service } from './reports/kpi-reports-v2.service';
import { BadActorReportV2Service } from './reports/bad-actor-v2.service';
import { CapacityGapReportV2Service } from './reports/capacity-gap-v2.service';
import { OpsReportsV2Service } from './ops-reports/ops-reports-v2.service';
import { ReportExportService } from './ops-reports/export/report-export.service';
import { LossValueReportV2Service } from './reports/loss-value-v2.service';
import { SessionBootstrapV2Service } from './session/session-bootstrap-v2.service';
import { PeriodOverviewService } from './period-overview/period-overview.service';
import { PlaReportsV2Service } from './pla-reports/pla-reports-v2.service';
import { ActivitySummaryV2Service } from './activity-summary/activity-summary-v2.service';
import { RcaPoliciesV2Service } from './rca-policies/rca-policies-v2.service';

/** The v2 read and command services `V2Module` provides to its controllers. */
export const V2_PROVIDERS = [
  SessionBootstrapV2Service,
  ApprovalInboxService,
  ApprovalChangesService,
  ...EQUIPMENT_READINESS_SERVICES,
  ProductionEventsV2Service,
  ProductionEventHistoryService,
  ProductionEventsV2CommandService,
  ProductionEventOperationsV2Service,
  StopVerificationService,
  EventReferencesValidator,
  SourceMappingsV2Service,
  AttributeMappingsV2Service,
  AttributeMappingPreviewService,
  IntakeQueriesV2Service,
  MqttPreviewV2Service,
  GatewayHealthV2Service,
  SignalsV2Service,
  CalendarsV2Service,
  CalendarInForceV2Service,
  CalendarPublishedWithV2Service,
  ProfilesV2Service,
  TransitionStandardsV2Service,
  PlansV2Service,
  PeriodsV2Service,
  LotDispositionsV2Service,
  UncertaintyBudgetsV2Service,
  UnitStreamsV2Service,
  PlantFlowV2Service,
  UnitImpactRulesV2Service,
  UnitPlantTotalV2Service,
  SiteLossV2Service,
  SourceAuthorityV2Service,
  SourceAuthorityDecisionsService,
  LossAccountingV2Service,
  LossAccountingDecisionsService,
  PeriodAccountingV2Service,
  LossAttributionV2Service,
  ReconciliationV2Service,
  ReconciliationExceptionsService,
  KpiReportsV2Service,
  LossValueReportV2Service,
  BadActorReportV2Service,
  CapacityGapReportV2Service,
  OpsReportsV2Service,
  ReportExportService,
  PeriodOverviewService,
  PlaReportsV2Service,
  ActivitySummaryV2Service,
  RcaPoliciesV2Service,
];
