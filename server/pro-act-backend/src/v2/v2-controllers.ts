import { ApprovalInboxV2Controller } from './approvals/approval-inbox-v2.controller';
import { EquipmentReadinessV2Controller } from './equipment-setup/equipment-readiness-v2.controller';
import { UnitGoLiveV2Controller } from './units/unit-go-live-v2.controller';
import { IntakeCapabilitiesV2Controller } from './intake/intake-capabilities-v2.controller';
import { MqttPreviewV2Controller } from './intake/mqtt-preview-v2.controller';
import { RcaKnowledgeV2Controller } from './rca-knowledge/rca-knowledge-v2.controller';
import { EventRcaLinkV2Controller } from './rca/event-rca-link-v2.controller';
import { RcaActionsV2Controller } from './rca/rca-actions-v2.controller';
import { RcaCasesV2Controller } from './rca/rca-cases-v2.controller';
import { RcaHistoryV2Controller } from './rca/rca-history-v2.controller';
import { RcaCaseCausesV2Controller } from './rca/rca-case-causes-v2.controller';
import { RcaCauseReportV2Controller } from './reports/rca-cause-report-v2.controller';
import { RcaPortfolioV2Controller } from './reports/rca-portfolio-v2.controller';
import { RcaLinksV2Controller } from './rca/rca-links-v2.controller';
import { RcaOccurrencesV2Controller } from './rca/rca-occurrences-v2.controller';
import { RcaCaseWorkspaceV2Controller } from './rca/rca-case-workspace-v2.controller';
import { EventReviewItemsV2Controller } from './event-review-items/event-review-items-v2.controller';
import { ProductionEventsV2Controller } from './production-events/production-events-v2.controller';
import { AttributeMappingsV2Controller } from './attribute-mappings/attribute-mappings-v2.controller';
import { CodeMappingRulesV2Controller } from './code-libraries/code-mapping-rules-v2.controller';
import { ImpactCodesV2Controller } from './code-libraries/impact-codes-v2.controller';
import { ReasonCodesV2Controller } from './code-libraries/reason-codes-v2.controller';
import { SourceMappingsV2Controller } from './source-mappings/source-mappings-v2.controller';
import { JobsV2Controller } from './jobs/jobs-v2.controller';
import { ProductionEventOperationsV2Controller } from './production-events/production-event-operations-v2.controller';
import { StopVerificationV2Controller } from './production-events/stop-verification-v2.controller';
import { ConnectionsV2Controller } from './intake/connections-v2.controller';
import { CodeAliasesV2Controller } from './intake/code-aliases-v2.controller';
import { GatewayHealthV2Controller } from './intake/gateway-health-v2.controller';
import { IngestionExceptionsV2Controller } from './intake/ingestion-exceptions-v2.controller';
import { IngestionJobsV2Controller } from './intake/ingestion-jobs-v2.controller';
import { ReplayRunsV2Controller } from './intake/replay-runs-v2.controller';
import { SignalsV2Controller } from './signals/signals-v2.controller';
import { CalendarScheduleV2Controller } from './calendars/calendar-schedule-v2.controller';
import { CalendarVersionsV2Controller } from './calendars/calendar-versions-v2.controller';
import { CrewsV2Controller } from './calendars/crews-v2.controller';
import { PlantClockV2Controller } from './calendars/plant-clock-v2.controller';
import { ProfilesV2Controller } from './profiles/profiles-v2.controller';
import { TransitionStandardsV2Controller } from './profiles/transition-standards-v2.controller';
import { RateImportsV2Controller } from './profiles/rate-imports-v2.controller';
import { RatesV2Controller } from './profiles/rates-v2.controller';
import { ValuationRatesV2Controller } from './profiles/valuation-rates-v2.controller';
import { PlanGenerationJobsV2Controller } from './plans/plan-generation-jobs-v2.controller';
import { PlanScenariosV2Controller } from './plans/plan-scenarios-v2.controller';
import { ProductionPlansV2Controller } from './plans/production-plans-v2.controller';
import { ProductionPlanReviewV2Controller } from './plans/production-plan-review-v2.controller';
import { UnitPeriodGrainsV2Controller } from './cadence/unit-period-grains-v2.controller';
import { PeriodAccountingV2Controller } from './accounting/period-accounting-v2.controller';
import { EventAttributedLossesV2Controller } from './accounting/event-attributed-losses-v2.controller';
import { LossLinesV2Controller } from './accounting/loss-lines-v2.controller';
import { ReconciliationV2Controller } from './reconciliation/reconciliation-v2.controller';
import { ReconciliationExceptionsV2Controller } from './reconciliation/exceptions-v2.controller';
import { ChangeProposalsV2Controller } from './reconciliation/change-proposals-v2.controller';
import { ActualsAdjustmentsV2Controller } from './periods/actuals-adjustments-v2.controller';
import { LotDispositionsV2Controller } from './quality-dispositions/lot-dispositions-v2.controller';
import { BufferLevelsV2Controller } from './plant-model/buffer-levels-v2.controller';
import { FlowRoutesV2Controller } from './plant-model/flow-routes-v2.controller';
import { UnitImpactRulesV2Controller } from './plant-model/unit-impact-rules-v2.controller';
import { UnitPlantTotalV2Controller } from './units/unit-plant-total-v2.controller';
import { SiteLossV2Controller } from './plant-model/site-loss-v2.controller';
import { StreamRunsV2Controller } from './plant-model/stream-runs-v2.controller';
import { UnitStreamsV2Controller } from './plant-model/unit-streams-v2.controller';
import { UncertaintyBudgetsV2Controller } from './uncertainty/uncertainty-budgets-v2.controller';
import { LossAccountingV2Controller } from './loss-accounting/loss-accounting-v2.controller';
import { PolicyVersionsV2Controller } from './plant-policies/policy-versions-v2.controller';
import { WorkflowPoliciesV2Controller } from './plant-policies/workflow-policies-v2.controller';
import { WorkReminderPoliciesV2Controller } from './plant-policies/work-reminder-policies-v2.controller';
import { EnginePoliciesV2Controller } from './plant-policies/engine-policies-v2.controller';
import { SourceAuthorityV2Controller } from './source-authority/source-authority-v2.controller';
import { ActualsJobsV2Controller } from './periods/actuals-jobs-v2.controller';
import { ExternalReportsV2Controller } from './periods/external-reports-v2.controller';
import { ProductionPeriodsV2Controller } from './periods/production-periods-v2.controller';
import { DeliveriesV2Controller } from './exports/deliveries-v2.controller';
import { ExportsV2Controller } from './exports/exports-v2.controller';
import { KpiReportsV2Controller } from './reports/kpi-reports-v2.controller';
import { DemandStatusesV2Controller } from './valuation/demand-statuses-v2.controller';
import { FinanceTextCorrectionsV2Controller } from './valuation/finance-text-corrections-v2.controller';
import { ValuationPoliciesV2Controller } from './valuation/valuation-policies-v2.controller';
import { BadActorReportV2Controller } from './reports/bad-actor-v2.controller';
import { CapacityGapReportV2Controller } from './reports/capacity-gap-v2.controller';
import { OpsReportsV2Controller } from './ops-reports/ops-reports-v2.controller';
import { ShiftNotesV2Controller } from './ops-reports/shift-notes-v2.controller';
import { ReportExportsV2Controller } from './ops-reports/export/report-exports-v2.controller';
import { LossValueReportV2Controller } from './reports/loss-value-v2.controller';
import { SessionBootstrapV2Controller } from './session/session-bootstrap-v2.controller';
import { RulesV2Controller } from './rules/rules-v2.controller';
import {
  PeriodSummariesV2Controller,
  WaterfallReportV2Controller,
} from './period-overview/period-overview-v2.controller';
import { PlaReportsV2Controller } from './pla-reports/pla-reports-v2.controller';
import { ActivitySummaryV2Controller } from './activity-summary/activity-summary-v2.controller';
import { ADMINISTRATION_V2_CONTROLLERS } from './administration/administration-v2.module';
import { RcaPoliciesV2Controller } from './rca-policies/rca-policies-v2.controller';

/** Every v2 route controller declared by `V2Module` (one list, in registration order). */
export const V2_CONTROLLERS = [
  ApprovalInboxV2Controller,
  EquipmentReadinessV2Controller,
  UnitGoLiveV2Controller,
  ProductionEventOperationsV2Controller,
  StopVerificationV2Controller,
  ProductionEventsV2Controller,
  EventReviewItemsV2Controller,
  SourceMappingsV2Controller,
  AttributeMappingsV2Controller,
  ReasonCodesV2Controller,
  ImpactCodesV2Controller,
  CodeMappingRulesV2Controller,
  JobsV2Controller,
  ConnectionsV2Controller,
  CodeAliasesV2Controller,
  GatewayHealthV2Controller,
  MqttPreviewV2Controller,
  IntakeCapabilitiesV2Controller,
  IngestionJobsV2Controller,
  IngestionExceptionsV2Controller,
  ReplayRunsV2Controller,
  SignalsV2Controller,
  CalendarVersionsV2Controller,
  CalendarScheduleV2Controller,
  PlantClockV2Controller,
  CrewsV2Controller,
  ProfilesV2Controller,
  RatesV2Controller,
  ValuationRatesV2Controller,
  TransitionStandardsV2Controller,
  RateImportsV2Controller,
  ProductionPlansV2Controller,
  ProductionPlanReviewV2Controller,
  PlanScenariosV2Controller,
  PlanGenerationJobsV2Controller,
  ProductionPeriodsV2Controller,
  ActualsAdjustmentsV2Controller,
  LotDispositionsV2Controller,
  UncertaintyBudgetsV2Controller,
  UnitStreamsV2Controller,
  StreamRunsV2Controller,
  FlowRoutesV2Controller,
  UnitImpactRulesV2Controller,
  UnitPlantTotalV2Controller,
  BufferLevelsV2Controller,
  SiteLossV2Controller,
  SourceAuthorityV2Controller,
  LossAccountingV2Controller,
  UnitPeriodGrainsV2Controller,
  PolicyVersionsV2Controller,
  WorkflowPoliciesV2Controller,
  WorkReminderPoliciesV2Controller,
  EnginePoliciesV2Controller,
  ExternalReportsV2Controller,
  ActualsJobsV2Controller,
  PeriodAccountingV2Controller,
  EventAttributedLossesV2Controller,
  LossLinesV2Controller,
  ReconciliationV2Controller,
  ReconciliationExceptionsV2Controller,
  ChangeProposalsV2Controller,
  ExportsV2Controller,
  DeliveriesV2Controller,
  KpiReportsV2Controller,
  DemandStatusesV2Controller,
  FinanceTextCorrectionsV2Controller,
  ValuationPoliciesV2Controller,
  LossValueReportV2Controller,
  BadActorReportV2Controller,
  CapacityGapReportV2Controller,
  OpsReportsV2Controller,
  ShiftNotesV2Controller,
  ReportExportsV2Controller,
  SessionBootstrapV2Controller,
  RulesV2Controller,
  RcaCasesV2Controller,
  RcaHistoryV2Controller,
  RcaCaseCausesV2Controller,
  RcaCauseReportV2Controller,
  RcaPortfolioV2Controller,
  RcaLinksV2Controller,
  RcaOccurrencesV2Controller,
  RcaCaseWorkspaceV2Controller,
  EventRcaLinkV2Controller,
  RcaActionsV2Controller,
  RcaKnowledgeV2Controller,
  PeriodSummariesV2Controller,
  WaterfallReportV2Controller,
  PlaReportsV2Controller,
  ActivitySummaryV2Controller,
  ...ADMINISTRATION_V2_CONTROLLERS,
  RcaPoliciesV2Controller,
];
