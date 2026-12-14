import { Navigate } from 'react-router-dom';
import { AdministrationRedirect } from '@/features/admin/shared/administration-redirect';
import { lazyNamedWithPreload } from '@/lib/lazy-with-preload';
import { UserManagementRedirect } from '@/features/users/user-management-redirect';
import { withGateEyebrow } from './route-gates';
import type { AppRoute } from './route-types';

/** Master data on v2: units, assets, products, plant hierarchy and RCA settings as sub-pages. */
const Units = lazyNamedWithPreload(() => import('@/features/master-data/units/units-page'), 'UnitsPage');
const UnitDetail = lazyNamedWithPreload(() => import('@/features/master-data/units/unit-detail-page'), 'UnitDetailPage');
const Assets = lazyNamedWithPreload(() => import('@/features/master-data/assets/assets-page'), 'AssetsPage');
const AssetDetail = lazyNamedWithPreload(() => import('@/features/master-data/assets/asset-detail-page'), 'AssetDetailPage');
const Products = lazyNamedWithPreload(() => import('@/features/master-data/products/products-page'), 'ProductsPage');
const ProductDetail = lazyNamedWithPreload(() => import('@/features/master-data/products/product-detail-page'), 'ProductDetailPage');
const Hierarchy = lazyNamedWithPreload(() => import('@/features/master-data/hierarchy/hierarchy-page'), 'HierarchyPage');
const RcaTemplates = lazyNamedWithPreload(() => import('@/features/master-data/rca/templates-page'), 'RcaTemplatesPage');
const RcaTemplateDetail = lazyNamedWithPreload(() => import('@/features/master-data/rca/template-detail-page'), 'RcaTemplateDetailPage');
const RcaCauses = lazyNamedWithPreload(() => import('@/features/master-data/rca/causes-page'), 'RcaCausesPage');
const Checklists = lazyNamedWithPreload(() => import('@/features/master-data/rca/checklists-page'), 'ChecklistsPage');
const ChecklistDetail = lazyNamedWithPreload(() => import('@/features/master-data/rca/checklist-detail-page'), 'ChecklistDetailPage');
/** Which stops open or recommend an investigation (page 32; moved from the Event Hub to Configuration, owner 13 Dec 2026). */
const RcaTriggers = lazyNamedWithPreload(() => import('@/features/event-hub/rca-policy/rca-policy-page'), 'RcaPolicyPage');
const FailureDictionary = lazyNamedWithPreload(() => import('@/features/master-data/reliability/failure-dictionary-page'), 'FailureDictionaryPage');
const FailureDictionaryImport = lazyNamedWithPreload(() => import('@/features/master-data/reliability/dictionary-import-page'), 'DictionaryImportPage');
/** Reliability plant data (SME D1 / D2 / D6 / D9 / D10; transition allowance 2.5.6). */
const PlantFlow = lazyNamedWithPreload(() => import('@/features/master-data/plant-flow/plant-flow-page'), 'PlantFlowPage');
const StopPolicy = lazyNamedWithPreload(() => import('@/features/master-data/reliability/policy/stop-policy-page'), 'StopPolicyPage');
const StandbyEquipment = lazyNamedWithPreload(() => import('@/features/master-data/reliability/standby/standby-page'), 'StandbyEquipmentPage');
const StandbyImport = lazyNamedWithPreload(() => import('@/features/master-data/reliability/standby/standby-import-page'), 'StandbyImportPage');
const UnitImpactRules = lazyNamedWithPreload(() => import('@/features/master-data/reliability/impact-rules/unit-impact-rules-page'), 'UnitImpactRulesPage');
const WorkOrders = lazyNamedWithPreload(() => import('@/features/master-data/reliability/work-orders/work-orders-page'), 'WorkOrdersPage');
const WorkOrderImport = lazyNamedWithPreload(() => import('@/features/master-data/reliability/work-orders/work-order-import-page'), 'WorkOrderImportPage');
/** Codes and declarative admin rules (plan 3.8): libraries, code pages, rule pages. */
const CodesAdmin = lazyNamedWithPreload(() => import('@/features/codes-admin/codes-admin-page'), 'CodesAdminPage');
const CodeDetail = lazyNamedWithPreload(() => import('@/features/codes-admin/codes/code-detail-page'), 'CodeDetailPage');
const RuleDetail = lazyNamedWithPreload(() => import('@/features/codes-admin/rules/rule-page'), 'RulePage');
const RuleNew = lazyNamedWithPreload(() => import('@/features/codes-admin/rules/rule-new-page'), 'RuleNewPage');
/** Valuation policy and demand statuses (plan 2.6 screens; USD only): list tabs and version pages. */
const Finance = lazyNamedWithPreload(() => import('@/features/finance/finance-page'), 'FinancePage');
const PolicyDetail = lazyNamedWithPreload(() => import('@/features/finance/policies/policy-detail-page'), 'PolicyDetailPage');
const PolicyNew = lazyNamedWithPreload(() => import('@/features/finance/policies/policy-new-page'), 'PolicyNewPage');
/** Administration on v2: users and their access, permissions, admin panel sections, tasks, audit log. */
const Users = lazyNamedWithPreload(() => import('@/features/users/user-management-page'), 'UserManagementPage');
const UserForm = lazyNamedWithPreload(() => import('@/features/users/user-form-page'), 'UserFormPage');
/** SME R1 / R6: delegations of approval roles (a tab of User management, or their own page). */
const DelegationsRoute = lazyNamedWithPreload(() => import('@/features/users/delegations-route'), 'DelegationsRoute');
const AdminPanel = lazyNamedWithPreload(() => import('@/features/admin/admin-page'), 'AdminPage');
/** Setup › Organizations & plants (moved from the Admin panel 22 Oct 2026) and its create / edit pages. */
const Plants = lazyNamedWithPreload(() => import('@/features/admin/plants/plants-page'), 'PlantsPage');
/** Configuration › Plant setup › Plant settings and › Loss accounting & valuation › Loss accounting rules (owner 10 Dec 2026). */
const PlantSettings = lazyNamedWithPreload(() => import('@/features/settings/settings-page'), 'SettingsPage');
const LossAccountingRules = lazyNamedWithPreload(() => import('@/features/settings/loss-accounting-rules-page'), 'LossAccountingRulesPage');
const OrganizationNew = lazyNamedWithPreload(() => import('@/features/admin/plants/hierarchy-form-page'), 'OrganizationNewPage');
const PlantNew = lazyNamedWithPreload(() => import('@/features/admin/plants/hierarchy-form-page'), 'PlantNewPage');
const OrganizationEdit = lazyNamedWithPreload(() => import('@/features/admin/plants/hierarchy-form-page'), 'OrganizationEditPage');
const PlantEdit = lazyNamedWithPreload(() => import('@/features/admin/plants/hierarchy-form-page'), 'PlantEditPage');
const AttributeForm = lazyNamedWithPreload(() => import('@/features/admin/attributes/attribute-form-page'), 'AttributeFormPage');
const Tasks = lazyNamedWithPreload(() => import('@/features/tasks/tasks-page'), 'TasksPage');
const TaskForm = lazyNamedWithPreload(() => import('@/features/tasks/task-form-page'), 'TaskFormPage');
const AuditLog = lazyNamedWithPreload(() => import('@/features/audit/audit-page'), 'AuditPage');
const AuditEntry = lazyNamedWithPreload(() => import('@/features/audit/audit-entry-page'), 'AuditEntryPage');
/** Cross-page equipment setup guide, listed separately under Administration. */
const EquipmentSetup = lazyNamedWithPreload(() => import('@/features/equipment-setup/equipment-setup-page'), 'EquipmentSetupPage');
/** A phase of the guide on its own sub page (owner 14 Dec 2026). */
const EquipmentSetupPhase = lazyNamedWithPreload(() => import('@/features/equipment-setup/setup-phase-page'), 'EquipmentSetupPhasePage');

/** Organizations & plants keeps the gate and name it had as its own menu entry (owner 10 Dec 2026). */
const PLANTS_GATE = { requires: 'canAdministerTenant', gateTitle: 'Organizations & plants' } as const;

/** Administration area: master data, codes, finance, users, permissions, audit, settings (T5, T7, T8). */
const ROUTES: readonly AppRoute[] = [
  // page 43 Ask 43.1: the overview merged into the setup guide (its counts are the guide's Plant records card)
  { path: '/master-data', element: <AdministrationRedirect kind="setup" /> },
  { path: '/equipment-setup', element: <EquipmentSetup />, preload: EquipmentSetup.preload },
  { path: '/equipment-setup/phase/:phaseKey', element: <EquipmentSetupPhase />, preload: EquipmentSetupPhase.preload },
  { path: '/master-data/setup', element: <AdministrationRedirect kind="setup" /> },
  { path: '/master-data/units', element: <Units />, preload: Units.preload },
  { path: '/master-data/units/new', element: <UnitDetail />, preload: UnitDetail.preload },
  { path: '/master-data/units/:unitId', element: <UnitDetail />, preload: UnitDetail.preload },
  { path: '/master-data/assets', element: <Assets />, preload: Assets.preload },
  { path: '/master-data/assets/new', element: <AssetDetail />, preload: AssetDetail.preload },
  { path: '/master-data/assets/:assetId', element: <AssetDetail />, preload: AssetDetail.preload },
  { path: '/master-data/products', element: <Products />, preload: Products.preload },
  { path: '/master-data/products/new', element: <ProductDetail />, preload: ProductDetail.preload },
  { path: '/master-data/products/:productId', element: <ProductDetail />, preload: ProductDetail.preload },
  // owner 10 Dec 2026: the hierarchy is a tab of Plant setup; the old address keeps working
  { path: '/master-data/hierarchy', element: <AdministrationRedirect kind="hierarchy" /> },
  { path: '/setup/hierarchy', element: <Hierarchy />, preload: Hierarchy.preload, requires: 'canReachMasterData', gateTitle: 'Plant hierarchy' },
  { path: '/master-data/rca/templates', element: <RcaTemplates />, preload: RcaTemplates.preload },
  { path: '/master-data/rca/templates/new', element: <RcaTemplateDetail />, preload: RcaTemplateDetail.preload },
  { path: '/master-data/rca/templates/:templateId', element: <RcaTemplateDetail />, preload: RcaTemplateDetail.preload },
  { path: '/master-data/rca/causes', element: <RcaCauses />, preload: RcaCauses.preload },
  { path: '/master-data/rca/checklists', element: <Checklists />, preload: Checklists.preload },
  { path: '/master-data/rca/checklists/new', element: <ChecklistDetail />, preload: ChecklistDetail.preload },
  { path: '/master-data/rca/checklists/:checklistId', element: <ChecklistDetail />, preload: ChecklistDetail.preload },
  { path: '/master-data/rca/triggers', element: <RcaTriggers />, preload: RcaTriggers.preload },
  { path: '/master-data/failure-dictionary', element: <FailureDictionary />, preload: FailureDictionary.preload },
  { path: '/master-data/failure-dictionary/import', element: <FailureDictionaryImport />, preload: FailureDictionaryImport.preload },
  { path: '/master-data/plant-flow', element: <PlantFlow />, preload: PlantFlow.preload },
  { path: '/master-data/stop-policy', element: <StopPolicy />, preload: StopPolicy.preload },
  { path: '/master-data/standby-equipment', element: <StandbyEquipment />, preload: StandbyEquipment.preload },
  { path: '/master-data/standby-equipment/import', element: <StandbyImport />, preload: StandbyImport.preload },
  { path: '/master-data/unit-impact-rules', element: <UnitImpactRules />, preload: UnitImpactRules.preload },
  // page 26 ruling 20: the refusal names the menu section, Reliability (eyebrow, no breadcrumb); who may open the page is unchanged
  { path: '/master-data/work-orders', element: <WorkOrders />, preload: WorkOrders.preload, gateEyebrow: 'Reliability' },
  // owner 15 Dec 2026: the CMMS import on its own step page ("Work-order operations › Import operations")
  { path: '/master-data/work-orders/import', element: <WorkOrderImport />, preload: WorkOrderImport.preload, gateEyebrow: 'Reliability' },
  // owner 12 Dec 2026: Unit state went with the `measurement` topic; an old link opens Production rules
  { path: '/master-data/unit-state', element: <Navigate to="/master-data/stop-policy" replace /> },
  { path: '/master-data/codes-rules', element: <CodesAdmin />, preload: CodesAdmin.preload },
  { path: '/master-data/codes-rules/rules/new', element: <RuleNew />, preload: RuleNew.preload },
  { path: '/master-data/codes-rules/rules/:ruleId', element: <RuleDetail />, preload: RuleDetail.preload },
  { path: '/master-data/codes-rules/:library/:codeId', element: <CodeDetail />, preload: CodeDetail.preload },
  // the Loss accounting & valuation entry is listed for more readers than Valuation: the page keeps its own gate
  { path: '/finance', element: <Finance />, preload: Finance.preload, requires: 'canViewAnalysis', gateTitle: 'Valuation' },
  { path: '/finance/policies/new', element: <PolicyNew />, preload: PolicyNew.preload, requires: 'canMaintainValuation', gateTitle: 'New valuation policy version' },
  { path: '/finance/policies/:policyId', element: <PolicyDetail />, preload: PolicyDetail.preload, requires: 'canViewAnalysis', gateTitle: 'Valuation' },
  // USD only (owner decision 9): an old exchange-rate link lands on Valuation (review focus 3)
  { path: '/finance/fx/:fxId', element: <Navigate to="/finance" replace /> },
  // the page itself refuses or sends a delegation-only user to /delegations (QA re-test 2026-10-19)
  { path: '/users', element: <Users />, preload: Users.preload, requires: 'canViewOperations' },
  { path: '/users/new', element: <UserForm />, preload: UserForm.preload },
  { path: '/users/:userId', element: <UserForm />, preload: UserForm.preload },
  { path: '/permissions', element: <UserManagementRedirect tab="permissions" /> },
  { path: '/delegations', element: <DelegationsRoute />, preload: DelegationsRoute.preload, requires: 'canDelegateApprovals' },
  // page 62 (owner D24, Asks 62.1 and 62.5): loss accounting drafters and approvers and master-data administrators too
  { path: '/admin', element: <AdminPanel />, preload: AdminPanel.preload, requires: 'canReachAdminPanel' },
  // the Plant setup entry is listed for more readers than Organizations & plants: these pages keep their own gate
  { path: '/setup/plants', element: <Plants />, preload: Plants.preload, ...PLANTS_GATE },
  { path: '/setup/plants/organizations/new', element: <OrganizationNew />, preload: OrganizationNew.preload, ...PLANTS_GATE },
  { path: '/setup/plants/new', element: <PlantNew />, preload: PlantNew.preload, ...PLANTS_GATE },
  { path: '/setup/plants/organizations/:organizationId/edit', element: <OrganizationEdit />, preload: OrganizationEdit.preload, ...PLANTS_GATE },
  { path: '/setup/plants/:plantId/edit', element: <PlantEdit />, preload: PlantEdit.preload, ...PLANTS_GATE },
  // the old Admin panel Plant settings tab's readers (the route gate of /admin; the page checks the tab's own rule)
  { path: '/setup/plant-settings', element: <PlantSettings />, preload: PlantSettings.preload, requires: 'canReachAdminPanel', gateTitle: 'Plant settings' },
  { path: '/setup/loss-accounting', element: <LossAccountingRules />, preload: LossAccountingRules.preload, requires: 'canReachAdminPanel', gateTitle: 'Loss accounting rules' },
  { path: '/admin/organizations/*', element: <AdministrationRedirect kind="plants" /> },
  { path: '/admin/plants/*', element: <AdministrationRedirect kind="plants" /> },
  { path: '/admin/attributes/new', element: <AttributeForm />, preload: AttributeForm.preload, requires: 'canReachAdminPanel', gateTitle: 'Custom attribute' },
  { path: '/admin/attributes/:attributeId', element: <AttributeForm />, preload: AttributeForm.preload, requires: 'canReachAdminPanel', gateTitle: 'Custom attribute' },
  // owner 15 Dec 2026: Tasks is a Reliability page; a refusal reads that section above its title
  { path: '/tasks', element: <Tasks />, preload: Tasks.preload, gateEyebrow: 'Reliability' },
  { path: '/tasks/new', element: <TaskForm />, preload: TaskForm.preload, gateEyebrow: 'Reliability' },
  { path: '/tasks/:taskId', element: <TaskForm />, preload: TaskForm.preload, gateEyebrow: 'Reliability' },
  { path: '/audit', element: <AuditLog />, preload: AuditLog.preload },
  { path: '/audit/:entryId', element: <AuditEntry />, preload: AuditEntry.preload },
  // the old Plant settings address: the gate of the pages it opens (10 Dec 2026)
  { path: '/settings', element: <AdministrationRedirect kind="settings" />, requires: 'canReachAdminPanel', gateTitle: 'Admin panel' },
  { path: '/codes-admin/*', element: <AdministrationRedirect kind="codes" /> },
];

/** Pages 43–55: the Configuration section (setup guide, master data, codes, organizations and plants, valuation). */
const CONFIGURATION_PATHS = ['/master-data', '/equipment-setup', '/setup', '/finance', '/codes-admin'] as const;
/** Pages 60–63: the Administration section (users, delegations, the Admin panel, the audit log). */
const ADMINISTRATION_PATHS = ['/users', '/permissions', '/delegations', '/admin', '/audit', '/settings'] as const;

/**
 * The pages keep the gate they had under the one "Master data" menu entry (`canReachMasterData`; each page
 * checks its own writers): since 21 Oct 2026 they are listed under several Setup entries with narrower menu
 * capabilities, which must not narrow who may open them by link. A refusal carries its section's eyebrow (pages
 * 43–63 C-1); work orders keep their own.
 */
const GATED_ROUTES: readonly AppRoute[] = ROUTES.map((route) =>
  route.path.startsWith('/master-data') && !route.requires ? { ...route, requires: 'canReachMasterData' as const } : route,
);

export const ADMINISTRATION_ROUTES: readonly AppRoute[] = withGateEyebrow(
  withGateEyebrow(GATED_ROUTES, 'Configuration', CONFIGURATION_PATHS),
  'Administration',
  ADMINISTRATION_PATHS,
);
