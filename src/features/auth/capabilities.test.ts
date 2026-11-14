import { describe, expect, it } from 'vitest';
import { capabilitiesOf, type CapabilityKey } from './capabilities';
import * as Roles from './server-role-sets';
import { effectiveRoles } from './effective-roles';

describe('capabilitiesOf', () => {
  it('a viewer-only plant is read-only and reaches the read screens only', () => {
    const caps = capabilitiesOf(['viewer']);
    expect(caps.isReadOnly).toBe(true);
    expect(caps.canViewOperations).toBe(true);
    expect(caps.canViewAnalysis).toBe(true);
    expect(caps.canManageMasterData).toBe(false);
    expect(caps.canUseIntegrationConsole).toBe(false);
    expect(caps.canAdministerTenant).toBe(false);
    expect(caps.canApprove).toBe(false);
  });

  it('no role at all (a plant the user is not a member of) is read-only and sees nothing', () => {
    const caps = capabilitiesOf([]);
    expect(caps.isReadOnly).toBe(true);
    expect(caps.canViewOperations).toBe(false);
    expect(caps.canViewAnalysis).toBe(false);
  });

  it('Marun E2E: operators record dispositions, so they reach the period Actuals & quality section (DISPOSITION_WRITERS)', () => {
    const operator = capabilitiesOf(['operator']);
    expect(operator.canWriteDispositions).toBe(true);
    expect(operator.canReachPeriodQuality).toBe(true);
    expect(capabilitiesOf(['production_engineer']).canReachPeriodQuality).toBe(true);
    expect(capabilitiesOf([]).canReachPeriodQuality).toBe(false);
  });

  it('any writable role next to viewer lifts the read-only state (mirrors WriteAccessGuard.canWrite)', () => {
    expect(capabilitiesOf(['viewer', 'operator']).isReadOnly).toBe(false);
    expect(capabilitiesOf(['Analyst', 'production_engineer']).isReadOnly).toBe(false);
  });

  it('master_data_admin opens Master Data, integration_admin the integration console, nothing else', () => {
    const masterData = capabilitiesOf(['Analyst', 'production_engineer', 'master_data_admin']);
    expect(masterData.canManageMasterData).toBe(true);
    expect(masterData.canUseIntegrationConsole).toBe(false);
    expect(masterData.canAdministerTenant).toBe(false);
    const integration = capabilitiesOf(['Engineer', 'production_engineer', 'integration_admin']);
    expect(integration.canUseIntegrationConsole).toBe(true);
    expect(integration.canManageMasterData).toBe(false);
  });

  it('approvers: TenantAdmin, Manager and manager_approver; engineers and operators are not', () => {
    expect(capabilitiesOf(['TenantAdmin', 'manager_approver']).canApprove).toBe(true);
    expect(capabilitiesOf(['Manager', 'manager_approver']).canApprove).toBe(true);
    expect(capabilitiesOf(['manager_approver']).canApprove).toBe(true);
    expect(capabilitiesOf(['Engineer', 'production_engineer']).canApprove).toBe(false);
    expect(capabilitiesOf(['Operator', 'operator']).canApprove).toBe(false);
  });

  it('audit readers mirror GET /audit-logs: admins and manager approvers; engineers, operators and viewers are not', () => {
    expect(capabilitiesOf(['TenantAdmin', 'manager_approver']).canViewAuditLogs).toBe(true);
    expect(capabilitiesOf(['Manager', 'manager_approver']).canViewAuditLogs).toBe(true);
    expect(capabilitiesOf(['Engineer', 'production_engineer', 'reliability_engineer']).canViewAuditLogs).toBe(false);
    expect(capabilitiesOf(['Operator', 'operator']).canViewAuditLogs).toBe(false);
    expect(capabilitiesOf(['viewer']).canViewAuditLogs).toBe(false);
  });

  it('operators reach the operations screens only', () => {
    const caps = capabilitiesOf(['Operator', 'operator']);
    expect(caps.canViewOperations).toBe(true);
    expect(caps.canViewAnalysis).toBe(false);
  });

  it('global admins hold everything; OrgAdmin can reach its permitted administration', () => {
    const superAdmin = capabilitiesOf(['SuperAdmin']);
    expect(Object.entries(superAdmin).filter(([key]) => key !== 'roles' && key !== 'isReadOnly' && key !== 'canReachDelegationsOnly').every(([, value]) => value === true)).toBe(true);
    const orgAdmin = capabilitiesOf(['OrgAdmin']);
    expect(orgAdmin.canUseAdminPanel).toBe(true);
    expect(orgAdmin.isSuperAdmin).toBe(false);
    expect(orgAdmin.canViewAuditLogs).toBe(true);
    expect(orgAdmin.canManageMasterData).toBe(true);
    // administrators record delegations inside User management, not under the delegation-only entry
    expect(superAdmin.canReachDelegationsOnly).toBe(false);
    expect(orgAdmin.canReachDelegationsOnly).toBe(false);
  });

  it.each(['viewer', 'Operator', 'operator', 'master_data_admin', 'integration_admin'])('%s does not gain the admin panel', (role) => {
    expect(capabilitiesOf([role]).canUseAdminPanel).toBe(false);
  });

  it('a manager reaches plant settings without gaining tenant administration', () => {
    const c = capabilitiesOf(['manager_approver']);
    expect(c.canUseAdminPanel).toBe(true);
    expect(c.canManagePlantSettings).toBe(true);
    expect(c.canAdministerTenant).toBe(false);
  });

  it('composes with effectiveRoles: a viewer persona switched to Demo Plant', () => {
    const grace = {
      role: 'Operator',
      tenantId: 'plant-demo-2',
      homeTenantId: 'plant-demo-2',
      organizationId: 'org-demo',
      scopes: [
        { tenantId: 'plant-demo-2', role: 'operator' },
        { tenantId: 'plant-demo', role: 'viewer' },
      ],
    };
    expect(capabilitiesOf(effectiveRoles(grace, { tenantId: 'plant-demo' })).isReadOnly).toBe(true);
    expect(capabilitiesOf(effectiveRoles(grace, { tenantId: 'plant-demo-2' })).isReadOnly).toBe(false);
  });

  describe('v2 write capabilities mirror the server role sets', () => {
    type WriteKey = Exclude<CapabilityKey, 'isSuperAdmin' | 'isReadOnly' | 'canViewOperations' | 'canViewAnalysis' | 'canManageMasterData' | 'canReachMasterData' | 'canUseIntegrationConsole' | 'canAdministerTenant' | 'canUseAdminPanel' | 'canReachAdminPanel' | 'canViewAuditLogs' | 'canApprove'>;
    const PINS: ReadonlyArray<[WriteKey, readonly string[]]> = [
      ['canWritePlans', Roles.PLAN_WRITERS],
      ['canApprovePlans', Roles.PLAN_APPROVERS],
      ['canWriteProfiles', Roles.PROFILE_WRITERS],
      ['canApproveProfiles', Roles.PROFILE_APPROVERS],
      ['canWriteCalendars', Roles.CALENDAR_WRITERS],
      ['canWritePeriods', Roles.PERIOD_WRITERS],
      ['canApproveAdjustments', Roles.ADJUSTMENT_APPROVERS],
      ['canApproveRevisions', Roles.REVISION_APPROVERS],
      ['canWriteBridges', Roles.BRIDGE_WRITERS],
      ['canWriteCodes', Roles.CODE_WRITERS],
      ['canAuthorRules', Roles.RULE_AUTHORS],
      ['canApproveRules', Roles.RULE_APPROVERS],
      ['canWriteRca', Roles.RCA_WRITERS],
      ['canWriteIntegration', Roles.INTEGRATION_WRITERS],
      ['canManageRcaPolicies', Roles.RCA_POLICY_WRITERS],
      ['canMaintainValuation', Roles.FINANCE_MAINTAINERS],
      ['canApproveValuation', Roles.FINANCE_APPROVERS],
      ['canWriteOeePolicy', Roles.OEE_POLICY_WRITERS],
      ['canWriteStandby', Roles.STANDBY_WRITERS],
      ['canWriteWorkOrders', Roles.WORK_ORDER_WRITERS],
      ['canWriteStateMappings', Roles.STATE_MAPPING_WRITERS],
      ['canWriteUnitImpactRules', Roles.UNIT_IMPACT_RULE_WRITERS],
      ['canWriteDispositions', Roles.DISPOSITION_WRITERS],
      ['canApproveDispositions', Roles.DISPOSITION_APPROVERS],
      ['canDelegateApprovals', Roles.DELEGATION_WRITERS],
      ['canVerifyStops', Roles.STOP_VERIFIERS],
      ['canValidateFailures', Roles.FAILURE_VALIDATORS],
      ['canWriteEvents', Roles.EVENT_WRITERS],
      ['canSplitReasons', Roles.REASON_SPLITTERS],
      ['canWriteUncertaintyBudgets', Roles.BUDGET_WRITERS],
      ['canApproveUncertaintyBudgets', Roles.BUDGET_APPROVERS],
      ['canAdoptTolerance', Roles.TOLERANCE_ADOPTERS],
      ['canWriteSourceAuthority', Roles.SOURCE_AUTHORITY_WRITERS],
      ['canApproveSourceAuthority', Roles.SOURCE_AUTHORITY_APPROVERS],
      ['canEditLossAccounting', Roles.LOSS_ACCOUNTING_WRITERS],
      ['canApproveLossAccounting', Roles.LOSS_ACCOUNTING_APPROVERS],
    ];
    const SCOPE_ROLES = ['manager_approver', 'production_accountant', 'quality_approver', 'metrology_approver', 'finance_approver', 'finance_maintainer', 'production_engineer', 'reliability_engineer', 'integration_admin', 'master_data_admin', 'operator', 'viewer'];

    it.each(PINS)('%s: exactly the scope roles of its server set, plus the global admins', (key, set) => {
      for (const role of SCOPE_ROLES) expect([role, capabilitiesOf([role])[key]]).toEqual([role, set.includes(role)]);
      expect(capabilitiesOf(['SuperAdmin'])[key]).toBe(true);
      expect(capabilitiesOf(['OrgAdmin'])[key]).toBe(true);
    });

    it('loss accounting: writers are the source authority writers and the plant administrator; approvers add the manager', () => {
      expect(capabilitiesOf(['TenantAdmin']).canEditLossAccounting).toBe(true);
      expect(capabilitiesOf(['TenantAdmin']).canApproveLossAccounting).toBe(false);
      expect(capabilitiesOf(['manager_approver']).canEditLossAccounting).toBe(false);
      expect(capabilitiesOf(['manager_approver']).canApproveLossAccounting).toBe(true);
      expect(Roles.LOSS_ACCOUNTING_WRITERS).toEqual([...Roles.SOURCE_AUTHORITY_WRITERS, 'TenantAdmin']);
      expect(Roles.LOSS_ACCOUNTING_APPROVERS).toEqual([...Roles.SOURCE_AUTHORITY_APPROVERS, 'manager_approver']);
    });

    it('legacy roles count through their D06 mapping (TenantAdmin/Manager approve, Engineer/Analyst write plans)', () => {
      const manager = capabilitiesOf(effectiveRoles({ role: 'Manager' }, { tenantId: null }));
      expect(manager.canApprovePlans && manager.canApproveAdjustments && manager.canManageRcaPolicies).toBe(true);
      // SME V1: production managers use approved rates but never set them
      expect([manager.canMaintainValuation, manager.canApproveValuation]).toEqual([false, false]);
      // ISO 9001: lot dispositions are decided by Quality / Lab, never by production management
      expect([manager.canWriteDispositions, manager.canApproveDispositions]).toEqual([true, false]);
      const engineer = capabilitiesOf(effectiveRoles({ role: 'Engineer' }, { tenantId: null }));
      expect([engineer.canWritePlans, engineer.canWritePeriods, engineer.canApprovePlans, engineer.canWriteCodes]).toEqual([true, true, false, false]);
    });

    it('Marun: an Analyst account with a plant-wide finance_approver grant decides restatement postings (Kamran)', () => {
      const plant = 'plant-1';
      const kamran: Parameters<typeof effectiveRoles>[0] = {
        role: 'Analyst',
        tenantId: plant,
        scopes: [
          { tenantId: plant, role: 'production_engineer' },
          { tenantId: plant, role: 'finance_approver' },
        ],
      };
      const caps = capabilitiesOf(effectiveRoles(kamran, { tenantId: plant }));
      expect([caps.canDecidePosting, caps.canSignOffMonth, caps.canApproveValuation]).toEqual([true, true, true]);
    });

    it('canWriteEvents: the event writers; a viewer (or no role) has no write capability at all', () => {
      expect(capabilitiesOf(['Operator', 'operator']).canWriteEvents).toBe(true);
      expect(capabilitiesOf(['production_engineer']).canWriteEvents).toBe(true);
      expect(capabilitiesOf(['reliability_engineer']).canWriteEvents).toBe(true);
      expect(capabilitiesOf(['manager_approver']).canWriteEvents).toBe(true);
      expect(capabilitiesOf(['SuperAdmin']).canWriteEvents).toBe(true);
      for (const roles of [['viewer'], []]) {
        const caps = capabilitiesOf(roles);
        expect(PINS.every(([key]) => !caps[key])).toBe(true);
        expect(caps.canWriteEvents).toBe(false);
        expect(caps.canWriteTasks).toBe(false);
      }
    });

    it('owner decision 2026-10-19: the production accountant reconciles but has read-only coding', () => {
      const sara = capabilitiesOf(['production_accountant']);
      expect(sara.canWriteEvents).toBe(false);
      expect(sara.canWriteTasks).toBe(true);
      expect(sara.canApproveRevisions).toBe(true);
    });
  });

  it('canReachAdminPanel: administrators, plant settings writers, loss accounting drafters and approvers, master-data administrators (page 62 Asks 62.1, 62.5)', () => {
    for (const role of ['SuperAdmin', 'TenantAdmin', 'manager_approver', 'production_accountant', 'integration_admin', 'master_data_admin']) {
      expect(capabilitiesOf([role]).canReachAdminPanel, role).toBe(true);
    }
    for (const role of ['production_engineer', 'reliability_engineer', 'quality_approver', 'operator', 'viewer']) {
      expect(capabilitiesOf([role]).canReachAdminPanel, role).toBe(false);
    }
  });

  it('money is hidden from operators only (owner 19 Oct 2026, QA audit)', () => {
    expect(capabilitiesOf(['Operator', 'operator']).canViewMoney).toBe(false);
    expect(capabilitiesOf(['operator']).canViewMoney).toBe(false);
    expect(capabilitiesOf(['Analyst', 'finance_approver']).canViewMoney).toBe(true);
    expect(capabilitiesOf(['production_engineer']).canViewMoney).toBe(true);
  });
});
