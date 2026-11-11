Route and page inventory — Traverse Forge (Phase 0, read-only, generated 2026-11-10)

Method: read `src/app/routes/*.tsx`, `route-gates.ts`, `src/App.tsx`, `src/features/auth/navigation-items.ts`, `src/features/analysis-navigation/analysis-pages.ts`; sub-surfaces from grep of Dialog/Sheet/Tabs components in the feature folders (names only). Gate column: "explicit" = `requires` named on the route; "menu" = filled from the sidebar item the path belongs to by `withMenuGates` (longest match); "overlay" = `canReachMasterData` added to every `/master-data*` path; "open" = no gate. No route uses a feature flag (`flag` exists on menu items but none sets it). Toasts: all pages share the global `Toaster` and `Sonner` mounted in `src/App.tsx` (`src/components/ui/toaster.tsx`, `src/components/ui/sonner.tsx`); per-page toasts are not listed. Unsaved-changes prompt: `UnsavedChangesDialogHost` (`src/features/ux-kit/unsaved-changes-dialog-host.tsx`) is global. File paths in tables are relative to `src/features/` unless they start with `src/`.

Total distinct route paths in `src/app/routes`: 125 (2 dev only, 7 redirects). Plus routes declared in `src/App.tsx` (`/`, `*`).

## Summary

| Section | Routes | Redirects |
|---|---|---|
| S1 Loss accounting | 21 | 1 |
| S2 Downtime | 9 | 0 |
| S3 RCA | 9 | 0 |
| S4 Dashboards & reports | 8 | 0 |
| S5 Setup & administration | 76 | 6 |
| S6 Authentication | 0 (login is not a route, see "outside") | 0 |
| Dev only | 2 | 0 |
| Total | 125 | 7 |

## S1 Loss accounting

The 8 PLA paths all render `PlaAnalyticsPage` (`pla-analytics/pla-analytics-page.tsx`) with a view chosen by path; the view components are lazy-loaded by key. Shared surfaces for all 8: `AnalyticsFilters`, `ViewPicker`, `AnalysisPageNav`, `ReportChrome`, export (`analytics-header.tsx`).

| Path | Page component (file) | Gate | Sub-surfaces | Charts | Tables | Notes |
|---|---|---|---|---|---|---|
| /pla-analytics | PlaAnalyticsPage > WaterfallTab (pla-analytics/tabs/waterfall-tab.tsx) | menu: canViewOperations | none found | yes (plan-trend-bars, series-chart) | yes (loss-table) | PLA overview |
| /pla-analytics/statement | PlaAnalyticsPage > StatementPage (pla-analytics/statement/statement-page.tsx) | menu: canViewOperations | none found | no | yes (statement-table.tsx) | Accounting statement |
| /pla-analytics/losses | PlaAnalyticsPage > LossesTab (pla-analytics/tabs/losses-tab.tsx) | menu: canViewOperations | `?breakdown=` views (loss-events, repeat-causes, opportunities): loss-tree-tab, opportunities-tab, repeat-causes-tab, loss-events | yes (loss-treemap.tsx) | yes (loss-events, repeat-causes-tab) | |
| /pla-analytics/trends | PlaAnalyticsPage > TrendsTab (pla-analytics/tabs/trends-tab.tsx) | menu: canViewOperations | none found | yes (plan-trend-bars, downtime-trend-bars, mtbf-trend-lines) | likely | |
| /pla-analytics/oee | PlaAnalyticsPage > OeeTab (pla-analytics/tabs/oee-tab.tsx) | menu: canViewOperations | none found | yes (oee-loss-chart.tsx) | yes (oee-group-table.tsx) | |
| /pla-analytics/reconciliation | PlaAnalyticsPage > ReconciliationView (pla-analytics/tabs/reconciliation-view.tsx) | menu: canViewOperations | quality-tab, reconciliation-tab; filter keys escalated/waiting | yes (residual-trend-card.tsx) | yes (period-list, lines-without-event, reconciliation-tab) | |
| /pla-analytics/valuation | PlaAnalyticsPage > LossValuationPage (pla-analytics/pages/valuation-page.tsx) | menu: canViewMoney | none found | no | likely | hidden from operators |
| /pla-analytics/capacity-gap | PlaAnalyticsPage > CapacityGapPage (pla-analytics/capacity-gap/capacity-gap-page.tsx) | menu: canViewOperations | none found | no | yes (capacity-gap-table.tsx) | unavailable in declared accounting mode (DeclaredUnavailable) |
| /planning | PlanningPage (plans-profiles-calendars/planning-page.tsx) | menu: canViewAnalysis | plans tab (plans/plans-tab.tsx); ConfirmDialog | no | yes | `/production-plans` redirects here |
| /production-plans | Navigate to /planning (redirect) | menu | none | no | no | redirect; preloads Planning |
| /planning/plans/new | NewPlanPage (plans-profiles-calendars/plans/plan-form-page.tsx) | menu: canViewAnalysis | FormDialog | no | yes (period-preview.tsx) | form page |
| /planning/plans/:planId | PlanPage (plans-profiles-calendars/plans/plan-page.tsx) | menu: canViewAnalysis | ConfirmDialog, approval dialogs | no | yes | |
| /planning/plans/:planId/versions/new | NewPlanVersionPage (plans/plan-form-page.tsx) | menu: canViewAnalysis | as plan form | no | yes | |
| /planning/plans/:planId/versions/:version/edit | EditPlanVersionPage (plans/plan-form-page.tsx) | menu: canViewAnalysis | as plan form | no | yes | |
| /period-accounting | PeriodAccountingPage (shell/period-accounting/period-accounting-page.tsx) | menu: canViewAnalysis | none | no | no | resolves plan in-component, then navigates to /plans/:planId or plan list |
| /plans/:planId | PlanDashboardPage (plan-dashboard/plan-dashboard-page.tsx) | menu (Plans): canViewAnalysis | tabs periods / plan; ApproveRevisionDialog, RejectDialog, ProposeCorrectionDialog, ConfirmDialog | yes (waterfall-chart.tsx) | yes (period-grid.tsx) | oversized file per CLAUDE.md |
| /plans/:planId/periods/:periodId/* | PeriodPage (plan-dashboard/period-page.tsx) | explicit: canReachPeriodQuality | section nav (period-section-nav.tsx) with nested routes under the splat; ApproveRevisionDialog, RejectDialog, ProposeCorrectionDialog, ConfirmDialog; PeriodDraftBoundary | yes (waterfall-chart.tsx) | yes (ledger-comparison, loss-accounting-statement, adjustments-section) | splat route with sub-pages |
| /plans/:planId/periods/:periodId/adjustments/new | ProposeAdjustmentPage (plan-dashboard/adjustments/propose-adjustment-page.tsx) | menu: canViewAnalysis | ConfirmDialog | no | maybe | form page |
| /plans/:planId/periods/:periodId/dispositions/new | RecordDispositionPage (plan-dashboard/dispositions/record-disposition-page.tsx) | explicit: canReachPeriodQuality | ConfirmDialog | no | maybe | form page |
| /month-close | MonthClosePage (month-close/month-close-page.tsx) | menu: canViewAnalysis | tabs by entry key (month, periods); ConfirmDialog | no | yes (close-prerequisites, close-exceptions) | |
| /measurement-uncertainty | UncertaintyPage (measurement-uncertainty/uncertainty-page.tsx) | menu: canViewAnalysis | ConfirmDialog | no | yes (components/budget-result.tsx) | |

## S2 Downtime

The 5 downtime paths all render `DowntimeAnalysisPage` (`downtime-analysis/downtime-page.tsx`) with a view chosen by path (page files in `downtime-analysis/pages/`).

| Path | Page component (file) | Gate | Sub-surfaces | Charts | Tables | Notes |
|---|---|---|---|---|---|---|
| /downtime | DowntimeAnalysisPage > overview-page.tsx | menu: canViewOperations | CloseStopDialog, CodeEventDialog | likely | yes | current stops, availability |
| /downtime/stops | DowntimeAnalysisPage > stops-page.tsx | menu: canViewOperations | CloseStopDialog, CodeEventDialog; view toggle list / timeline | no | yes | stops and timeline |
| /downtime/causes | DowntimeAnalysisPage > causes-page.tsx | menu: canViewOperations | view toggles reasons / assets / lost-production | yes (charts/pareto-chart.tsx, reason-pareto.tsx) | yes (bad-actors.tsx) | |
| /downtime/trends | DowntimeAnalysisPage > trends-page.tsx | menu: canViewOperations | view toggles trend / crew / calendar | yes (charts/trend-chart.tsx, trend-panel.tsx) | yes (crew-comparison.tsx) | |
| /downtime/reliability | DowntimeAnalysisPage > reliability-page.tsx | menu: canViewOperations | none found | likely | yes (reliability-card.tsx) | MTBF/MTTR; S3 secondary |
| /events | EventHubPage (event-hub/event-hub-page.tsx) | menu: canViewOperations | BulkCodeDialog, CloseStopDialog, CodeEventDialog, MergeDialog, SelectAllMatchingDialog (event-list-dialogs.tsx); status filters | no | yes | oversized file per CLAUDE.md |
| /events/new | EventFormPage (event-hub/event-form-page.tsx) | explicit: canWriteEvents | ConfirmDialog, ConflictDialog | no | no | form page |
| /events/:eventId | EventDetailPage (event-hub/event-detail-page.tsx) | menu (Event Hub): canViewOperations | tabs details / evidence / periods / related / repair / conflicts / history (event-detail-tabs.tsx, `?tab=`); CloseStopDialog, RetractEventDialog, SplitDialog (event-detail-actions.tsx) | no | yes | |
| /events/:eventId/edit | EventFormPage (event-hub/event-form-page.tsx) | explicit: canWriteEvents | ConfirmDialog, ConflictDialog | no | no | form page |

## S3 RCA

| Path | Page component (file) | Gate | Sub-surfaces | Charts | Tables | Notes |
|---|---|---|---|---|---|---|
| /events/rca-triggers | RcaPolicyPage (event-hub/rca-policy/rca-policy-page.tsx) | menu (Event Hub): canViewOperations | not inspected | no | likely | RCA trigger settings; lives under /events; S2 secondary |
| /rca | RcaListPage (rca/pages/rca-list-page.tsx) | menu: canViewOperations | status filters (on-time, overdue, pending, completed) | no | yes | |
| /rca/new | NewCasePage (rca/pages/new-case-page.tsx) | menu: canViewOperations | `?eventId=` prefill | no | no | form |
| /rca/:caseId/* | CaseWorkspacePage (rca/case/case-workspace-page.tsx) | menu: canViewOperations | nav tabs (case-nav.tsx): Overview, Evidence, Analysis, Recommendations & actions, Links & outcome, History; nested routes under the splat (definition, overview, evidence, analysis, actions, links, history); AddCauseDialog, CancelActionDialog, ConnectionDialog, EventDialog, NodeDialog, ToolDialog, ConfirmDialog; export menu (case-export-menu.tsx) | no recharts (diagram is a node graph) | yes | splat route; RcaDraftBoundary |
| /rca-knowledge-base | RcaKnowledgePage (rca-knowledge/rca-knowledge-page.tsx) | menu: canViewAnalysis | published / unpublished filter | no | yes | |
| /rca-knowledge-base/:entryId | KnowledgeEntryPage (rca-knowledge/knowledge-entry-page.tsx) | menu: canViewAnalysis | not inspected | no | maybe | |
| /reliability/bad-actors | BadActorPage (rca/bad-actors/bad-actor-page.tsx) | menu: canViewAnalysis | not inspected | no (grep) | yes | |
| /reliability/causes | CauseReportPage (rca/causes-report/cause-report-page.tsx) | menu: canViewAnalysis | not inspected | no (grep) | yes | recurring causes |
| /reliability/portfolio | PortfolioPage (rca/portfolio/portfolio-page.tsx) | menu: canViewAnalysis | not inspected | no (grep) | yes | cause portfolio |

## S4 Dashboards & reports

| Path | Page component (file) | Gate | Sub-surfaces | Charts | Tables | Notes |
|---|---|---|---|---|---|---|
| /dashboard | AnalyticsDashboard (pla-analytics/dashboard/analytics-dashboard.tsx) | menu: canViewOperations | task filter keys (critical, open, overdue) | yes (plan-trend-chart, downtime-pareto, downtime-trend-chart, mtbf-trend-chart, oee-section) | yes (latest-events, top-assets-table) | |
| /reports | ReportsV2Page (pla-analytics/reports/reports-page.tsx) | menu: canViewAnalysis | report picker keys management / pla / downtime / reliability; export | no recharts found | yes (production-report, loss-value-card) | |
| /approvals | ApprovalInboxPage (approvals/approval-inbox-page.tsx) | menu: canReachApprovals | ApprovalDecisionDialog, RejectDialog, ConfirmDialog | no | yes (approval-inbox-columns, approval-inbox-groups) | |
| /approvals/:kind/:id | ApprovalDetailPage (approvals/approval-detail-page.tsx) | menu: canReachApprovals | ApproveRevisionDialog, RejectDialog, ConfirmDialog; approval-changes-panel | no | yes | |
| /my-queue | MyQueuePage (month-close/my-queue-page.tsx) | menu: canViewOperations | tabs Periods / RCA actions / Tasks (my-periods-tab.tsx) | no | yes | "My work" |
| /tasks | TasksPage (tasks/tasks-page.tsx) | menu: canViewOperations | summary filter keys (open, overdue, completed); ConfirmDialog | no | yes | menu section is Asset reliability |
| /tasks/new | TaskFormPage (tasks/task-form-page.tsx) | menu: canViewOperations | ConfirmDialog | no | no | form |
| /tasks/:taskId | TaskFormPage (tasks/task-form-page.tsx) | menu: canViewOperations | ConfirmDialog | no | no | form |

## S5 Setup & administration

Master-data paths carry an overlay gate: every path starting `/master-data` without explicit `requires` gets `canReachMasterData` (administration.tsx). Sub-surface names for master data, finance, users, admin and integration are feature-level (found by grep under the feature folder), not verified per page.

| Path | Page component (file) | Gate | Sub-surfaces | Charts | Tables | Notes |
|---|---|---|---|---|---|---|
| /setup/profiles | SetupProfilesPage (plans-profiles-calendars/planning-page.tsx) | menu: canViewAnalysis | tabs profiles / streams / transitions | no | yes | Profiles & rates |
| /setup/calendars | SetupCalendarsPage (plans-profiles-calendars/planning-page.tsx) | menu: canViewAnalysis | CrewDialog, RotationDialog, FormDialog, ConfirmDialog | no | yes (calendar-version-list.tsx) | Calendars & crews |
| /planning/profiles/new | NewProfilePage (plans-profiles-calendars/profiles/profile-editor-page.tsx) | explicit: canWriteProfiles | ConfirmDialog | no | maybe | |
| /planning/profiles/import | RateImportPage (plans-profiles-calendars/profiles/rate-import-page.tsx) | menu: canViewAnalysis | csv import (ux-kit/csv-import) | no | yes | |
| /planning/profiles/:profileId | ProfilePage (plans-profiles-calendars/profiles/profile-page.tsx) | menu: canViewAnalysis | ConfirmDialog | no | yes | |
| /planning/profiles/:profileId/edit | EditProfilePage (profiles/profile-editor-page.tsx) | menu: canViewAnalysis | ConfirmDialog | no | maybe | |
| /planning/calendars/new | NewCalendarVersionPage (plans-profiles-calendars/calendars/calendar-editor-page.tsx) | explicit: canWriteCalendars | CrewDialog, RotationDialog | no | yes (calendar-preview-table, crew-rotation-editor) | |
| /planning/calendars/:versionId | CalendarVersionPage (calendars/calendar-editor-page.tsx) | menu: canViewAnalysis | CrewDialog, RotationDialog | no | yes | |
| /planning/calendars/:versionId/edit | CalendarVersionPage (calendars/calendar-editor-page.tsx) | menu: canViewAnalysis | CrewDialog, RotationDialog | no | yes | |
| /master-data | MasterDataOverviewPage (master-data/overview/master-data-overview-page.tsx) | overlay: canReachMasterData | reachable-pages-overview | no | no | |
| /equipment-setup | EquipmentSetupPage (equipment-setup/equipment-setup-page.tsx) | menu: canReachSetupGuide | phase steps (equipment, connection, rules, validation, first-run, analysis) | no | no | Setup guide |
| /master-data/setup | Navigate to /equipment-setup (AdministrationRedirect kind=setup) | overlay | none | no | no | redirect (keeps search and hash) |
| /master-data/units | UnitsPage (master-data/units/units-page.tsx) | overlay | EditorSheet, dialogs (area level) | no | yes | |
| /master-data/units/new | UnitDetailPage (master-data/units/unit-detail-page.tsx) | overlay | ConfirmDialog | no | maybe | |
| /master-data/units/:unitId | UnitDetailPage (units/unit-detail-page.tsx) | overlay | ConfirmDialog | no | maybe | |
| /master-data/assets | AssetsPage (master-data/assets/assets-page.tsx) | overlay | EditorSheet, dialogs | no | yes | |
| /master-data/assets/new | AssetDetailPage (master-data/assets/asset-detail-page.tsx) | overlay | AttributeValueDialog | no | maybe | |
| /master-data/assets/:assetId | AssetDetailPage (assets/asset-detail-page.tsx) | overlay | AttributeValueDialog | no | maybe | |
| /master-data/products | ProductsPage (master-data/products/products-page.tsx) | overlay | EditorSheet, dialogs | no | yes | |
| /master-data/products/new | ProductDetailPage (master-data/products/product-detail-page.tsx) | overlay | dialogs | no | maybe | |
| /master-data/products/:productId | ProductDetailPage (products/product-detail-page.tsx) | overlay | dialogs | no | maybe | |
| /master-data/hierarchy | HierarchyPage (master-data/hierarchy/hierarchy-page.tsx) | overlay | NodeDialog, MoveNodeDialog | no | tree | |
| /master-data/rca/templates | RcaTemplatesPage (master-data/rca/templates-page.tsx) | overlay | dialogs | no | yes | RCA library; S3 secondary |
| /master-data/rca/templates/new | RcaTemplateDetailPage (master-data/rca/template-detail-page.tsx) | overlay | dialogs | no | maybe | |
| /master-data/rca/templates/:templateId | RcaTemplateDetailPage (rca/template-detail-page.tsx) | overlay | dialogs | no | maybe | |
| /master-data/rca/causes | RcaCausesPage (master-data/rca/causes-page.tsx) | overlay | CauseDialog, CauseMoveDialog, CauseRetireDialog | no | yes | |
| /master-data/rca/checklists | ChecklistsPage (master-data/rca/checklists-page.tsx) | overlay | dialogs | no | yes | |
| /master-data/rca/checklists/new | ChecklistDetailPage (master-data/rca/checklist-detail-page.tsx) | overlay | dialogs | no | maybe | |
| /master-data/rca/checklists/:checklistId | ChecklistDetailPage (rca/checklist-detail-page.tsx) | overlay | dialogs | no | maybe | |
| /master-data/failure-dictionary | FailureDictionaryPage (master-data/reliability/failure-dictionary-page.tsx) | overlay | RetireEntryDialog, dialogs | no | yes | |
| /master-data/failure-dictionary/import | DictionaryImportPage (master-data/reliability/dictionary-import-page.tsx) | overlay | csv import | no | yes | |
| /master-data/plant-flow | PlantFlowPage (master-data/plant-flow/plant-flow-page.tsx) | overlay | FlowRouteDialog, BufferLevelDialog; alternate / feed tabs | no (diagram) | yes | |
| /master-data/stop-policy | StopPolicyPage (master-data/reliability/policy/stop-policy-page.tsx) | overlay | dialogs | no | yes | |
| /master-data/standby-equipment | StandbyEquipmentPage (master-data/reliability/standby/standby-page.tsx) | overlay | RetireStandbyDialog | no | yes | |
| /master-data/standby-equipment/import | StandbyImportPage (reliability/standby/standby-import-page.tsx) | overlay | csv import | no | yes | |
| /master-data/unit-impact-rules | UnitImpactRulesPage (reliability/impact-rules/unit-impact-rules-page.tsx) | overlay | dialogs | no | yes | |
| /master-data/work-orders | WorkOrdersPage (reliability/work-orders/work-orders-page.tsx) | overlay: canReachMasterData (menu item says canReachWorkOrders) | dialogs | no | yes | menu section Asset reliability; gate mismatch |
| /master-data/unit-state | UnitStatePage (reliability/unit-state/unit-state-page.tsx) | overlay | dialogs | no | yes | |
| /master-data/codes-rules | CodesAdminPage (codes-admin/codes-admin-page.tsx) | overlay | draft / root filters; CodeCreateDialog, AddDialog, SaveResultDialog, ConfirmDialog | no | yes | |
| /master-data/codes-rules/rules/new | RuleNewPage (codes-admin/rules/rule-new-page.tsx) | overlay | builder / simulation views; SaveResultDialog | no | maybe | |
| /master-data/codes-rules/rules/:ruleId | RulePage (codes-admin/rules/rule-page.tsx) | overlay | tabs details / builder / mappings / simulation / versions | no | yes | |
| /master-data/codes-rules/:library/:codeId | CodeDetailPage (codes-admin/codes/code-detail-page.tsx) | overlay | tabs details / mappings / versions | no | yes | |
| /codes-admin/* | Navigate to /master-data/codes-rules/... (AdministrationRedirect kind=codes) | menu (Codes & failures): canReachCodesSetup | none | no | no | redirect |
| /finance | FinancePage (finance/finance-page.tsx) | menu: canViewAnalysis | tabs policies / fx / demand; FormDialog, ConfirmDialog | no | yes | Valuation |
| /finance/policies/new | PolicyNewPage (finance/policies/policy-new-page.tsx) | explicit: canMaintainValuation | ConfirmDialog | no | maybe | |
| /finance/policies/:policyId | PolicyDetailPage (finance/policies/policy-detail-page.tsx) | menu: canViewAnalysis | ConfirmDialog | no | yes | |
| /finance/fx/:fxId | FxRateDetailPage (finance/fx/fx-rate-detail-page.tsx) | menu: canViewAnalysis | ConfirmDialog | no | yes | |
| /users | UserManagementPage (users/user-management-page.tsx) | explicit: canViewOperations (page checks further) | tabs users / permissions / delegations (`?tab=`); active / inactive filter; GrantByEmailDialog, GrantScopeDialog, AdminDialog, ConfirmDialog | no | yes | |
| /users/new | UserFormPage (users/user-form-page.tsx) | menu: canUseUserManagement | ConfirmDialog | no | no | |
| /users/:userId | UserFormPage (users/user-form-page.tsx) | menu: canUseUserManagement | ConfirmDialog, GrantScopeDialog | no | maybe | |
| /permissions | Navigate to /users?tab=permissions (UserManagementRedirect) | menu: canUseUserManagement | none | no | no | redirect |
| /delegations | DelegationsRoute (users/delegations-route.tsx) | explicit: canDelegateApprovals | delegation form, dialogs | no | yes | |
| /admin | AdminPage (admin/admin-page.tsx) | menu: canUseAdminPanel | tabs branding / attributes / automation / settings (`?tab=`); SwitchPlantDialog, SiteDialog, SaveResultDialog, ConfirmDialog | no | yes | |
| /setup/plants | PlantsPage (admin/plants/plants-page.tsx) | menu: canAdministerTenant | SiteDialog, ConfirmDialog | no | yes | Organizations & plants |
| /setup/plants/organizations/new | OrganizationNewPage (admin/plants/hierarchy-form-page.tsx) | menu: canAdministerTenant | ConfirmDialog | no | no | |
| /setup/plants/new | PlantNewPage (admin/plants/hierarchy-form-page.tsx) | menu: canAdministerTenant | ConfirmDialog | no | no | |
| /setup/plants/organizations/:organizationId/edit | OrganizationEditPage (admin/plants/hierarchy-form-page.tsx) | menu: canAdministerTenant | ConfirmDialog | no | no | |
| /setup/plants/:plantId/edit | PlantEditPage (admin/plants/hierarchy-form-page.tsx) | menu: canAdministerTenant | ConfirmDialog | no | no | |
| /admin/organizations/* | Navigate to /setup/plants/organizations/... (AdministrationRedirect kind=plants) | menu (Admin panel): canUseAdminPanel | none | no | no | redirect |
| /admin/plants/* | Navigate to /setup/plants/... (AdministrationRedirect kind=plants) | menu (Admin panel): canUseAdminPanel | none | no | no | redirect |
| /admin/attributes/new | AttributeFormPage (admin/attributes/attribute-form-page.tsx) | menu: canUseAdminPanel | AttributeValueDialog | no | no | |
| /admin/attributes/:attributeId | AttributeFormPage (admin/attributes/attribute-form-page.tsx) | menu: canUseAdminPanel | AttributeValueDialog | no | no | |
| /audit | AuditPage (audit/audit-page.tsx) | menu: canViewAuditLogs | tabs entries / work-summary | no | yes | |
| /audit/:entryId | AuditEntryPage (audit/audit-entry-page.tsx) | menu: canViewAuditLogs | none found | no | yes | |
| /settings | Navigate to /admin?tab=settings (AdministrationRedirect kind=settings) | menu (Admin panel): canUseAdminPanel | none | no | no | redirect |
| /connectivity | ConsolePage (integration-console/pages/console-page.tsx) | explicit: canReachIntegration (plus IntegrationPageGate) | tabs connections / jobs / mappings / quarantine / signals / diagnostics / discovery / production-loss-events / profile / setup; AddDialog, BindSourceDialog, JobCommandDialog, EditorSheet, ConfirmDialog | yes (trend-chart.tsx) | yes | Integration |
| /connectivity/connections/new | ConnectionEditorPage (integration-console/pages/connection-editor-page.tsx) | explicit: canReachIntegration | step views basics / connection / auth / tls / dns / read / version / advanced | no | no | |
| /connectivity/connections/:connectionId | ConnectionPage (integration-console/pages/connection-page.tsx) | explicit: canReachIntegration | tabs signals / diagnostics / jobs; JobCommandDialog, BindSourceDialog, EditorSheet | yes (trend-chart) | yes | |
| /connectivity/connections/:connectionId/edit | ConnectionEditorPage (pages/connection-editor-page.tsx) | explicit: canReachIntegration | as new | no | no | |
| /connectivity/connections/:connectionId/signals/new | SignalEditorPage (pages/signal-editor-page.tsx) | explicit: canReachIntegration | ConfirmDialog | no | no | |
| /connectivity/quarantine/:exceptionId | ExceptionPage (pages/exception-page.tsx) | explicit: canReachIntegration | ConfirmDialog | no | maybe | |
| /connectivity/mappings/new | SourceMappingEditorPage (pages/source-mapping-editor-page.tsx) | explicit: canReachIntegration | ConfirmDialog | no | maybe | |
| /connectivity/mappings/:mappingId | SourceMappingEditorPage (pages/source-mapping-editor-page.tsx) | explicit: canReachIntegration | ConfirmDialog | no | maybe | |
| /connectivity/source-status | StatusMappingsPage (integration-console/status-mappings/status-mappings-page.tsx) | explicit: canReviewSourceStatusRules | dialogs | no | yes | approvers reach it from approvals |
| /connectivity/source-authority | SourceAuthorityPage (integration-console/source-authority/source-authority-page.tsx) | explicit: canReviewSourcePriority | dialogs | no | yes | approvers reach it from approvals |
| /enhanced-historian | HistorianPage (integration-console/historian/historian-page.tsx) | explicit: canReachIntegration | not inspected | likely (time series) | maybe | Enhanced historian |

## Dev only

Built only when `import.meta.env.DEV`; no gate.

| Path | Page component (file) | Gate | Sub-surfaces | Charts | Tables | Notes |
|---|---|---|---|---|---|---|
| /dev/ux-kit | UxKitPlayground (ux-kit/ux-kit-playground.tsx) | open (outside menu) | not inspected | maybe | maybe | Dev only |
| /dev/error-test | DevErrorTest (ux-kit/dev-error-test.tsx) | open | none | no | no | Dev only |

## Routes declared outside src/app/routes

All in `src/App.tsx`:
- `/` : `Navigate to /dashboard` (redirect, replace).
- `*` : `NotFoundRoute` renders `NotFound` (`src/pages/NotFound.tsx`, lazy), embedded in the shell when signed in, standalone otherwise.
- Login: there is no `/login` route. `ProtectedRoute` renders `LoginForm` (`src/components/LoginForm.tsx`) in place of any protected page when there is no session (S6); `SessionRecovery` (`src/features/auth/session-recovery.tsx`) on startup error; spinner while loading. Login feature folder: `src/features/login/`.
- Route wrapping: `RouteCapabilityGate` (`src/app/routes/route-capability-gate.tsx`) denied page per route; `RouteErrorBoundary` (`src/features/ux-kit/errors/route-error-boundary.tsx`); `PeriodDraftBoundary`; `RcaDraftBoundary`.
- Global: `Toaster`, `Sonner`, `UnsavedChangesDialogHost`, providers `AppThemeProvider`, `PlantSelectionProvider`, `DisplayCurrencyProvider`, `CalendarPreferenceProvider`.

## Shell components

- Layout: `src/components/Layout.tsx` (composes header, sidebar, drawer, `PlantAccessGuard`, `HighlightTarget`).
- Header: `src/features/shell/app-header.tsx`, `header-brand.tsx`, `brand-mark.tsx`, `user-badge.tsx`, `plant-timezone-readout.tsx`, `header-approvals.tsx`, `pending-approvals-badge.tsx`.
- Sidebar: `src/features/shell/app-sidebar.tsx`, `sidebar-group.tsx`, `sidebar-link.tsx`, `sidebar-collapse-button.tsx`, `sidebar-width.ts`; mobile `navigation-drawer.tsx`; modes `use-shell-mode.ts`, `use-media-query.ts`; menu data `src/features/auth/navigation-items.ts` (sections Overview, Daily operations, PLA, Downtime analysis, Asset reliability, Configuration, Integration, Administration).
- Theme toggle: `src/features/shell/theme-toggle.tsx`, `theme-provider.tsx`, `theme-storage.ts`; branding `use-branding.ts`, `use-brand-appearance.ts`, `brand-colors.ts`.
- Plant selector: `src/features/plant-selector/plant-selector.tsx`, `plant-tree.tsx`, `tree-row.tsx`.
- Notifications: `src/features/notifications/notification-bell.tsx`, `notification-list.tsx`, `notification-item.tsx`.
- Shared page kit: `src/features/ux-kit/` (`page-layout`, `data-state.tsx`, `editor-sheet.tsx`, `confirm-dialog.tsx`, `add-dialog`, `data-table`, `csv-import`, `chart-figure.tsx`).

## Uncertain

- Gate values marked "menu" were derived from `navigation-items.ts` and the longest-match rule of `withMenuGates`; the `activeNavItem` matcher was not read, so edge cases (for example `/admin/attributes/*`, `/events/rca-triggers`) could differ. `route-gates.test.tsx` holds the expected values.
- Sub-surfaces for master-data, finance, users, admin and integration pages are feature-folder-level, not verified per route; "maybe", "likely" and "not inspected" cells were not opened.
- Chart and table cells for PLA and downtime views are inferred from which chart files exist and which view component imports them; individual files were not opened to confirm.
- `/rca/:caseId/*` and `/plans/:planId/periods/:periodId/*` are splat routes; their nested sub-pages are not separate paths here.
- `/tasks` is placed in S4 (task workflow) though the menu lists it under Asset reliability; `/master-data/work-orders` is in S5 though the menu lists it under Asset reliability.
- The brief estimated about 112 paths; the route files hold 125 distinct paths (hand count of the route arrays, with 5 downtime and 8 PLA paths expanded from `analysis-pages.ts`).
