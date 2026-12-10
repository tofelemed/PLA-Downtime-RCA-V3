import * as ServerRoles from './server-role-sets';

/**
 * What the UI lets the user reach, decided from the effective roles in the acting plant
 * (`effective-roles.ts`). Menus and page gates read these instead of the legacy `user.role`; the
 * server still refuses anything the roles do not allow (403 FORBIDDEN_ROLE / READ_ONLY_ROLE).
 */
export interface Capabilities {
  /** effective roles in the acting plant, as the server would resolve them */
  roles: string[];
  isSuperAdmin: boolean;
  /** every role held in the acting plant is read-only (or none is held): no write can succeed */
  isReadOnly: boolean;
  /** the operations screens every role sees (dashboard, events, downtime, tasks) */
  canViewOperations: boolean;
  /** the analysis and planning screens (reports, plans, RCA, codes, finance, historian) */
  canViewAnalysis: boolean;
  /**
   * the period workspace's Actuals & quality section: analysis readers, and the disposition writers
   * (operators record lot dispositions, SME E3 / `DISPOSITION_WRITERS`) who see only that section
   */
  canReachPeriodQuality: boolean;
  /**
   * owner 19 Oct 2026 (QA audit, no money for operators): loss value and valuation pages, value columns,
   * value exports and the Reports link; every role but the operations-only (operator) roles
   */
  canViewMoney: boolean;
  canManageMasterData: boolean;
  /**
   * the Master data menu entry: code-library readers, master-data administrators, and writers of
   * reliability pages; each section retains its own capability gate
   */
  canReachMasterData: boolean;
  /** Setup → Plant & equipment (units, assets, products, hierarchy, plant flow; 21 Oct 2026) */
  canReachPlantEquipment: boolean;
  /** Setup → Codes & failures (code libraries and rules, failure dictionary) */
  canReachCodesSetup: boolean;
  /** Configuration → Production rules (stop and plan policy, unit impact rules, standby equipment) */
  canReachProductionRules: boolean;
  /**
   * owner 10 Dec 2026: Plant settings and Loss accounting rules (moved out of the Admin panel) for the readers of the old
   * Plant settings tab: administrators, plant settings writers, loss accounting drafters and approvers
   */
  canReadPlantSettings: boolean;
  /** Configuration → Plant setup (organizations & plants, plant settings, plant hierarchy): whoever opens one of them */
  canReachPlantSetup: boolean;
  /** Configuration → Loss accounting & valuation (loss accounting rules, valuation): whoever opens one of them */
  canReachLossValuation: boolean;
  /** Administration → Admin panel menu entry: readers of Custom attributes or Branding (its remaining tabs) */
  canReachAdminTabs: boolean;
  /**
   * RCA library (page 54 Ask 54.1, owner D24): master-data administrators and RCA writers open it; manager approvers and
   * master-data administrators change it (the server's master-data writers), reliability engineers read it
   */
  canReachRcaLibrary: boolean;
  /** Reliability → Work-order operations */
  canReachWorkOrders: boolean;
  canUseIntegrationConsole: boolean;
  /**
   * owner 18 Oct 2026: the Integration section (Connectivity, Source Priority, Enhanced
   * Historian) is shown to SuperAdmin only; the server keeps its own role rules
   */
  canReachIntegration: boolean;
  /**
   * maker-checker reviewers reach their review page by the approvals inbox link although the Integration
   * menu is hidden: Source Priority for its approvers (production accounting); SuperAdmin always
   */
  canReviewSourcePriority: boolean;
  /** user management, permissions, settings of the plant; Setup › Organizations & plants (read, and the plant's sites) */
  canAdministerTenant: boolean;
  /** 22 Oct 2026: create plants and edit organizations / plants (SuperAdmin, OrgAdmin); the server keeps its row flags */
  canManagePlants: boolean;
  /** QA re-test 2026-10-19: the User management workspace (users, permissions, delegations): administrators */
  canUseUserManagement: boolean;
  /**
   * QA re-test 2026-10-19: approval-role holders who are not administrators reach only their delegations, under
   * their own menu entry "Approval delegations" (`/delegations`), not "User management"
   */
  canReachDelegationsOnly: boolean;
  /**
   * QA re-test 2026-10-19 (W-OP): Pending approvals for the roles that decide some inbox kind
   * (`APPROVAL_DECIDERS`, operators included: duplicate-stop merges); never for a read-only plant
   */
  canReachApprovals: boolean;
  /**
   * QA re-test 2026-10-19 (L16): the Equipment setup guide is a configuration journey for the roles that set
   * equipment up or review it (analysis readers, master-data administrators); operations-only roles do not
   * see it
   */
  canReachSetupGuide: boolean;
  canUseAdminPanel: boolean;
  /**
   * Page 62 (owner D24, Asks 62.1 and 62.5): who may open the Admin panel: its users, loss accounting drafters and
   * approvers (Plant settings), master-data administrators (Custom attributes). Each tab and card keeps its own rule.
   */
  canReachAdminPanel: boolean;
  canViewAuditLogs: boolean;
  /** approve plans, profiles, rules and RCAs */
  canApprove: boolean;
  /** v2 write capabilities, one per server `@Roles` set (`server-role-sets.ts`) */
  canWritePlans: boolean;
  canApprovePlans: boolean;
  /** profiles and rates */
  canWriteProfiles: boolean;
  canApproveProfiles: boolean;
  canWriteCalendars: boolean;
  /** 7.8: mark a unit live through the go-live gate */
  canMarkUnitLive: boolean;
  /** period accounting: draft lines, submit, cancel, recompute */
  canWritePeriods: boolean;
  /** approve / reject actuals adjustments (manager approvers only, `ADJUSTMENT_APPROVERS`) */
  canApproveAdjustments: boolean;
  /**
   * approve / reject submitted revisions, revise approved periods, decide change proposals (production
   * accounting too, SME R1, `REVISION_APPROVERS`); adjustments stay with `canApproveAdjustments`
   */
  canApproveRevisions: boolean;
  /** SME R4: propose a correction of an approved period of a closing or locked month */
  canProposeCorrections: boolean;
  /** SME R1 / R4 month close: plant management closes quantities, finance signs off and locks */
  canCloseMonthQuantities: boolean;
  canSignOffMonth: boolean;
  canReviewMonthMateriality: boolean;
  canReopenMonth: boolean;
  /** SME R5: posting date and treatment of a restatement (finance approvers) */
  canDecidePosting: boolean;
  /** owner decision 14 Oct 2026 (SME R2): certify a production day (plant management) */
  canCertifyDay: boolean;
  /** bridge lines (SME R8: production accounting only) */
  canWriteBridges: boolean;
  /** SME E3: record lot dispositions and recovery movements (operators and production) */
  canWriteDispositions: boolean;
  /** SME E3: approve / reject them (manager approvers, never the author) */
  canApproveDispositions: boolean;
  /** SME E4: record uncertainty budgets / approve them (metrology / instrumentation owner, never the author) */
  canWriteUncertaintyBudgets: boolean;
  canApproveUncertaintyBudgets: boolean;
  /** SME E4: adopt an approved budget as the unit's absolute reconciliation tolerance */
  canAdoptTolerance: boolean;
  /** owner 15 Oct 2026: draft source authority versions / approve them (production accounting, never the author) */
  canWriteSourceAuthority: boolean;
  canApproveSourceAuthority: boolean;
  /** declared mode: draft loss accounting versions (plant settings) / approve them (production accounting, manager; never the author) */
  canEditLossAccounting: boolean;
  canApproveLossAccounting: boolean;
  canWriteCodes: boolean;
  canAuthorRules: boolean;
  canApproveRules: boolean;
  canWriteRca: boolean;
  /** intake connections, jobs, signals, replay, quarantine and mappings */
  canWriteIntegration: boolean;
  /** RCA trigger policies (manager approvers) */
  canManageRcaPolicies: boolean;
  /** SME V1: draft valuation policies, valuation rates and demand statuses (finance maintainers) */
  canMaintainValuation: boolean;
  /** SME V1: approve / retire them (finance approvers, never the author) */
  canApproveValuation: boolean;
  /** oee_policy versions over HTTP: micro-stop thresholds and the transition allowance (manager approvers) */
  canWriteOeePolicy: boolean;
  /** SME D9: register / retire standby equipment and import its demand / test log */
  canWriteStandby: boolean;
  /** SME D10: import CMMS work-order operations */
  canWriteWorkOrders: boolean;
  /** SME D1 / D2: unit state mapping versions and staleness settings */
  canWriteStateMappings: boolean;
  /** plan 1.10: draft unit impact rules (master data, reliability engineers, manager approvers) */
  canWriteUnitImpactRules: boolean;
  /** SME R1 / R6: record delegations of approval roles (administrators for anyone, holders for themselves) */
  canDelegateApprovals: boolean;
  /** SME D13: verify stop coding as the unit's supervisor / validate failure detail as maintenance */
  canVerifyStops: boolean;
  canValidateFailures: boolean;
  /**
   * v2 production events and stops: create, code, split, merge, bulk code, close, retract, review items and
   * duplicate-stop decisions (`EVENT_WRITERS`, owner decision 2026-10-19: the production accountant has
   * read-only coding)
   */
  canWriteEvents: boolean;
  /**
   * owner decision 2026-10-30 (`REASON_SPLITTERS`): split a stop or a production loss across several reasons, or
   * remove such a split; the operator records one reason
   */
  canSplitReasons: boolean;
  /** tasks: any member whose role is not read-only (WriteAccessGuard) */
  canWriteTasks: boolean;
  /**
   * plant display settings (calendar system, digits): the server's tenant-setting rule
   * (`app-settings-access.policy.ts` canWriteSetting: TenantAdmin or manager_approver in the plant, SuperAdmin)
   */
  canManagePlantSettings: boolean;
}

const GLOBAL_ROLES = ['SuperAdmin', 'OrgAdmin'];
/** server/pro-act-backend/src/app-settings/app-settings-access.policy.ts canWriteSetting (tenant-owned settings) */
const PLANT_SETTINGS_WRITERS = ['TenantAdmin', 'manager_approver'] as const;
const OPERATIONS_ONLY_ROLES: ReadonlySet<string> = new Set(['Operator', 'operator']);
const MONEY_EXCLUDED_ROLES: ReadonlySet<string> = new Set(ServerRoles.MONEY_EXCLUDED_ROLES);
const READ_ONLY_ROLES: ReadonlySet<string> = new Set(ServerRoles.READ_ONLY_ROLES);

const holdsAny = (roles: readonly string[], wanted: readonly string[]): boolean =>
  roles.some((role) => wanted.includes(role));

type WriteCapabilities = Omit<Capabilities, 'roles' | 'isSuperAdmin' | 'isReadOnly' | 'canViewOperations' | 'canViewAnalysis' | 'canReachPeriodQuality' | 'canViewMoney' | 'canManageMasterData' | 'canReachMasterData' | 'canReachPlantEquipment' | 'canReachCodesSetup' | 'canReachProductionRules' | 'canReadPlantSettings' | 'canReachPlantSetup' | 'canReachLossValuation' | 'canReachAdminTabs' | 'canReachRcaLibrary' | 'canReachWorkOrders' | 'canUseIntegrationConsole' | 'canReachIntegration' | 'canReviewSourcePriority' | 'canAdministerTenant' | 'canManagePlants' | 'canUseUserManagement' | 'canReachDelegationsOnly' | 'canReachApprovals' | 'canReachSetupGuide' | 'canUseAdminPanel' | 'canReachAdminPanel' | 'canViewAuditLogs' | 'canApprove'>;

/** The v2 write capabilities; a read-only plant gets none (the server's WriteAccessGuard runs first). */
function writeCapabilitiesOf(held: readonly string[], readOnly: boolean): WriteCapabilities {
  const may = (set: readonly string[]) => !readOnly && ServerRoles.satisfiesAnyRole(held, set);
  return {
    canWritePlans: may(ServerRoles.PLAN_WRITERS),
    canApprovePlans: may(ServerRoles.PLAN_APPROVERS),
    canWriteProfiles: may(ServerRoles.PROFILE_WRITERS),
    canApproveProfiles: may(ServerRoles.PROFILE_APPROVERS),
    canWriteCalendars: may(ServerRoles.CALENDAR_WRITERS),
    canMarkUnitLive: may(ServerRoles.UNIT_GO_LIVE_ROLES),
    canWritePeriods: may(ServerRoles.PERIOD_WRITERS),
    canApproveAdjustments: may(ServerRoles.ADJUSTMENT_APPROVERS),
    canApproveRevisions: may(ServerRoles.REVISION_APPROVERS),
    canProposeCorrections: may(ServerRoles.CORRECTION_PROPOSERS),
    canCloseMonthQuantities: may(ServerRoles.QUANTITY_CLOSERS),
    canSignOffMonth: may(ServerRoles.FINANCE_SIGNERS),
    canReviewMonthMateriality: may(ServerRoles.MATERIALITY_REVIEWERS),
    canReopenMonth: may(ServerRoles.MONTH_REOPENERS),
    canDecidePosting: may(ServerRoles.POSTING_DECIDERS),
    canCertifyDay: may(ServerRoles.DAY_CERTIFIERS),
    canWriteBridges: may(ServerRoles.BRIDGE_WRITERS),
    canWriteDispositions: may(ServerRoles.DISPOSITION_WRITERS),
    canApproveDispositions: may(ServerRoles.DISPOSITION_APPROVERS),
    canWriteUncertaintyBudgets: may(ServerRoles.BUDGET_WRITERS),
    canApproveUncertaintyBudgets: may(ServerRoles.BUDGET_APPROVERS),
    canAdoptTolerance: may(ServerRoles.TOLERANCE_ADOPTERS),
    canWriteSourceAuthority: may(ServerRoles.SOURCE_AUTHORITY_WRITERS),
    canApproveSourceAuthority: may(ServerRoles.SOURCE_AUTHORITY_APPROVERS),
    canEditLossAccounting: may(ServerRoles.LOSS_ACCOUNTING_WRITERS),
    canApproveLossAccounting: may(ServerRoles.LOSS_ACCOUNTING_APPROVERS),
    canWriteCodes: may(ServerRoles.CODE_WRITERS),
    canAuthorRules: may(ServerRoles.RULE_AUTHORS),
    canApproveRules: may(ServerRoles.RULE_APPROVERS),
    canWriteRca: may(ServerRoles.RCA_WRITERS),
    canWriteIntegration: may(ServerRoles.INTEGRATION_WRITERS),
    canManageRcaPolicies: may(ServerRoles.RCA_POLICY_WRITERS),
    canMaintainValuation: may(ServerRoles.FINANCE_MAINTAINERS),
    canApproveValuation: may(ServerRoles.FINANCE_APPROVERS),
    canWriteOeePolicy: may(ServerRoles.OEE_POLICY_WRITERS),
    canWriteStandby: may(ServerRoles.STANDBY_WRITERS),
    canWriteWorkOrders: may(ServerRoles.WORK_ORDER_WRITERS),
    canWriteStateMappings: may(ServerRoles.STATE_MAPPING_WRITERS),
    canWriteUnitImpactRules: may(ServerRoles.UNIT_IMPACT_RULE_WRITERS),
    canDelegateApprovals: may(ServerRoles.DELEGATION_WRITERS),
    canVerifyStops: may(ServerRoles.STOP_VERIFIERS),
    canValidateFailures: may(ServerRoles.FAILURE_VALIDATORS),
    canWriteEvents: may(ServerRoles.EVENT_WRITERS),
    canSplitReasons: may(ServerRoles.REASON_SPLITTERS),
    canWriteTasks: !readOnly,
    canManagePlantSettings: may(PLANT_SETTINGS_WRITERS),
  };
}

/** Page 62 (owner D24): the Admin panel's readers — its users, loss accounting drafters and approvers, master-data administrators. */
function reachesAdminPanel(held: readonly string[], writes: WriteCapabilities, canManageMasterData: boolean): boolean {
  if (holdsAny(held, [...GLOBAL_ROLES, 'TenantAdmin']) || canManageMasterData) return true;
  return writes.canManagePlantSettings || writes.canEditLossAccounting || writes.canApproveLossAccounting;
}

export function capabilitiesOf(roles: readonly string[]): Capabilities {
  const held = [...roles];
  const readOnly = !held.some((role) => !READ_ONLY_ROLES.has(role));
  const writes = writeCapabilitiesOf(held, readOnly);
  const canViewAnalysis = held.some((role) => !OPERATIONS_ONLY_ROLES.has(role));
  const canManageMasterData = holdsAny(held, [...GLOBAL_ROLES, 'TenantAdmin', 'master_data_admin']);
  const isSuperAdmin = held.includes('SuperAdmin');
  const canAdministerTenant = holdsAny(held, [...GLOBAL_ROLES, 'TenantAdmin']);
  const canUseAdminPanel = canAdministerTenant || writes.canManagePlantSettings;
  const canReadPlantSettings = canUseAdminPanel || writes.canEditLossAccounting || writes.canApproveLossAccounting;
  return {
    ...writes,
    roles: held,
    isSuperAdmin,
    isReadOnly: readOnly,
    canViewOperations: held.length > 0,
    canViewAnalysis,
    canReachPeriodQuality: canViewAnalysis || writes.canWriteDispositions,
    // the server withholds money from the same roles (MoneyRedactionInterceptor, `canViewMoney`)
    canViewMoney: held.some((role) => !MONEY_EXCLUDED_ROLES.has(role)),
    canManageMasterData,
    canReachMasterData:
      canViewAnalysis || canManageMasterData || writes.canWriteOeePolicy || writes.canWriteStandby || writes.canWriteWorkOrders || writes.canWriteStateMappings || writes.canWriteUnitImpactRules,
    // each Setup entry is listed for whoever may open one of its pages (the same rules as the page gates)
    // page 48 Ask 48.3: period writers open Plant flow (buffer levels), so the entry lists for them too
    canReachPlantEquipment: canManageMasterData || writes.canWriteProfiles || writes.canWritePeriods,
    canReachCodesSetup: held.length > 0 || canManageMasterData || writes.canValidateFailures,
    // every analysis role reads Production rules, read-only (page 51 Ask 51.2, owner D24)
    canReachProductionRules:
      canManageMasterData || canViewAnalysis || writes.canWriteOeePolicy || writes.canWriteStandby || writes.canWriteUnitImpactRules,
    canReadPlantSettings,
    canReachPlantSetup: canAdministerTenant || canReadPlantSettings || canManageMasterData || writes.canWriteCodes,
    canReachLossValuation: canViewAnalysis || canReadPlantSettings,
    canReachAdminTabs: canAdministerTenant || canManageMasterData,
    canReachWorkOrders: canManageMasterData || writes.canWriteWorkOrders,
    canReachRcaLibrary: canManageMasterData || writes.canWriteRca,
    canUseIntegrationConsole: holdsAny(held, [...GLOBAL_ROLES, 'TenantAdmin', 'integration_admin']),
    canReachIntegration: isSuperAdmin,
    canReviewSourcePriority: isSuperAdmin || writes.canApproveSourceAuthority,
    canAdministerTenant,
    canManagePlants: holdsAny(held, GLOBAL_ROLES),
    canUseUserManagement: holdsAny(held, [...GLOBAL_ROLES, 'TenantAdmin']),
    canReachDelegationsOnly: writes.canDelegateApprovals && !holdsAny(held, [...GLOBAL_ROLES, 'TenantAdmin']),
    canReachApprovals: !readOnly && ServerRoles.satisfiesAnyRole(held, ServerRoles.APPROVAL_DECIDERS),
    canReachSetupGuide: canViewAnalysis || canManageMasterData,
    canUseAdminPanel,
    canReachAdminPanel: reachesAdminPanel(held, writes, canManageMasterData),
    // the server's GET /audit-logs roles (read in the acting plant only)
    canViewAuditLogs: ServerRoles.satisfiesAnyRole(held, ServerRoles.AUDIT_READERS),
    canApprove: holdsAny(held, [...GLOBAL_ROLES, 'TenantAdmin', 'Manager', 'manager_approver']),
  };
}

/** A key of the boolean capabilities (what a menu item or page gate names). */
export type CapabilityKey = {
  [K in keyof Capabilities]: Capabilities[K] extends boolean ? K : never;
}[keyof Capabilities];
