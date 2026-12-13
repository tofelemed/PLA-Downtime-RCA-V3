import { Navigate } from 'react-router-dom';
import { lazyNamedWithPreload } from '@/lib/lazy-with-preload';
import { withGateEyebrow } from './route-gates';
import type { AppRoute } from './route-types';

const Approvals = lazyNamedWithPreload(() => import('@/features/approvals/approval-inbox-page'), 'ApprovalInboxPage');
const ApprovalDetail = lazyNamedWithPreload(() => import('@/features/approvals/approval-detail-page'), 'ApprovalDetailPage');

/** Plans (Production) and the profiles / calendars pages of Setup: the list pages and their record / form sub-pages. */
const Planning = lazyNamedWithPreload(() => import('@/features/plans-profiles-calendars/planning-page'), 'PlanningPage');
const SetupProfiles = lazyNamedWithPreload(() => import('@/features/plans-profiles-calendars/planning-page'), 'SetupProfilesPage');
const SetupCalendars = lazyNamedWithPreload(() => import('@/features/plans-profiles-calendars/planning-page'), 'SetupCalendarsPage');
const PlanPage = lazyNamedWithPreload(() => import('@/features/plans-profiles-calendars/plans/plan-page'), 'PlanPage');
const NewPlan = lazyNamedWithPreload(() => import('@/features/plans-profiles-calendars/plans/plan-form-page'), 'NewPlanPage');
const EditPlanVersion = lazyNamedWithPreload(() => import('@/features/plans-profiles-calendars/plans/plan-form-page'), 'EditPlanVersionPage');
const NewPlanVersion = lazyNamedWithPreload(() => import('@/features/plans-profiles-calendars/plans/plan-form-page'), 'NewPlanVersionPage');
const ProfilePage = lazyNamedWithPreload(() => import('@/features/plans-profiles-calendars/profiles/profile-page'), 'ProfilePage');
const NewProfile = lazyNamedWithPreload(() => import('@/features/plans-profiles-calendars/profiles/profile-editor-page'), 'NewProfilePage');
const EditProfile = lazyNamedWithPreload(() => import('@/features/plans-profiles-calendars/profiles/profile-editor-page'), 'EditProfilePage');
const RateImport = lazyNamedWithPreload(() => import('@/features/plans-profiles-calendars/profiles/rate-import-page'), 'RateImportPage');
const CalendarVersion = lazyNamedWithPreload(() => import('@/features/plans-profiles-calendars/calendars/calendar-editor-page'), 'CalendarVersionPage');
const NewCalendarVersion = lazyNamedWithPreload(() => import('@/features/plans-profiles-calendars/calendars/calendar-editor-page'), 'NewCalendarVersionPage');
/** `/plans/:planId` opens the Period register filtered to the plan (owner P02 D1); one period's workspace and its forms. */
const PlanRegisterRedirect = lazyNamedWithPreload(() => import('@/features/period-register/plan-register-redirect'), 'PlanRegisterRedirect');
const PeriodPage = lazyNamedWithPreload(() => import('@/features/plan-dashboard/period-page'), 'PeriodPage');
/** Month close of the plant (EXPERT_REVIEW Area 3, phase R-B). */
const MonthClose = lazyNamedWithPreload(() => import('@/features/month-close/month-close-page'), 'MonthClosePage');
/** "My work" (UX audit §5.7): the reconciliation queue (EXPERT_REVIEW Area 3, phase R-C), RCA actions and tasks. */
const MyQueue = lazyNamedWithPreload(() => import('@/features/month-close/my-queue-page'), 'MyQueuePage');
const ProposeAdjustment = lazyNamedWithPreload(() => import('@/features/plan-dashboard/adjustments/propose-adjustment-page'), 'ProposeAdjustmentPage');
const RecordDisposition = lazyNamedWithPreload(() => import('@/features/plan-dashboard/dispositions/record-disposition-page'), 'RecordDispositionPage');
/** Owner P02 D1: the PLA menu entry is the Period register of the header units and window (plan or no plan). */
const PeriodAccounting = lazyNamedWithPreload(() => import('@/features/shell/period-accounting/period-accounting-page'), 'PeriodAccountingPage');
/** SME E4 uncertainty budgets per measurement boundary (justification of the reconciliation tolerance). */
const MeasurementUncertainty = lazyNamedWithPreload(() => import('@/features/measurement-uncertainty/uncertainty-page'), 'UncertaintyPage');
const NewUncertaintyBudget = lazyNamedWithPreload(() => import('@/features/measurement-uncertainty/new-budget-page'), 'NewBudgetPage');

/** The denied page of Plans and its plan pages and forms (page 33 ruling 13): the Daily operations section as eyebrow. */
const PLANS_GATE = { gateEyebrow: 'Daily operations' } as const;

/** The denied page of Period accounting (page 9): the PLA section as eyebrow and one way onward (owner D16 for 7.9). */
const PERIOD_ACCOUNTING_GATE = { gateEyebrow: 'Production loss analysis', gateBack: { to: '/pla-analytics', label: 'PLA overview' } } as const;

/** The Setup pages here (Profiles & rates, Calendars & crews; pages 52, 53): their refusals read "Configuration" (C-1). */
const SETUP_PATHS = ['/setup/profiles', '/setup/calendars', '/planning/profiles', '/planning/calendars'] as const;

/**
 * Planning routes of the production area (owned by the planning track; spread into `PRODUCTION_ROUTES`).
 * The old `/production-plans` list now lives in `/planning`; its links keep working.
 */
const planningRoutes: readonly AppRoute[] = [
  // owner 13 Dec 2026: Pending approvals is My work's To approve tab; the old list address redirects there with its query
  { path: '/approvals', element: <Approvals />, preload: Approvals.preload },
  // the approval pages keep their addresses and their gate (the approvers), now that no menu entry names `/approvals`
  { path: '/approvals/:kind/:id', element: <ApprovalDetail />, preload: ApprovalDetail.preload, requires: 'canReachApprovals', gateTitle: 'Approval' },
  { path: '/production-plans', element: <Navigate to="/planning" replace />, preload: Planning.preload },
  { path: '/planning', element: <Planning />, preload: Planning.preload, ...PLANS_GATE },
  // Setup → Profiles & rates and Calendars & crews (owner 21 Oct 2026); sub-pages keep their /planning/… paths
  { path: '/setup/profiles', element: <SetupProfiles />, preload: SetupProfiles.preload, gateTitle: 'Profiles & rates' },
  { path: '/setup/calendars', element: <SetupCalendars />, preload: SetupCalendars.preload, gateTitle: 'Calendars & crews' },
  { path: '/planning/plans/new', element: <NewPlan />, preload: NewPlan.preload, ...PLANS_GATE },
  { path: '/planning/plans/:planId', element: <PlanPage />, preload: PlanPage.preload, ...PLANS_GATE },
  { path: '/planning/plans/:planId/versions/new', element: <NewPlanVersion />, preload: NewPlanVersion.preload, ...PLANS_GATE },
  { path: '/planning/plans/:planId/versions/:version/edit', element: <EditPlanVersion />, preload: EditPlanVersion.preload, ...PLANS_GATE },
  { path: '/planning/profiles/new', element: <NewProfile />, preload: NewProfile.preload, requires: 'canWriteProfiles', gateTitle: 'Profile editing' },
  // page 53 rulings 17, 18: the import and edit addresses are gated like the server's rights (who may act is unchanged)
  { path: '/planning/profiles/import', element: <RateImport />, preload: RateImport.preload, requires: 'canApproveProfiles', gateTitle: 'Rate import' },
  { path: '/planning/profiles/:profileId', element: <ProfilePage />, preload: ProfilePage.preload },
  { path: '/planning/profiles/:profileId/edit', element: <EditProfile />, preload: EditProfile.preload, requires: 'canWriteProfiles', gateTitle: 'Profile editing' },
  { path: '/planning/calendars/new', element: <NewCalendarVersion />, preload: NewCalendarVersion.preload, requires: 'canWriteCalendars', gateTitle: 'Calendar editing' },
  { path: '/planning/calendars/:versionId', element: <CalendarVersion />, preload: CalendarVersion.preload },
  { path: '/planning/calendars/:versionId/edit', element: <CalendarVersion />, preload: CalendarVersion.preload },
  // page 9's gate has the page header (eyebrow and title, no breadcrumb) and leads on to the PLA overview (UI review 9.17)
  { path: '/period-accounting', element: <PeriodAccounting />, preload: PeriodAccounting.preload, ...PERIOD_ACCOUNTING_GATE },
  { path: '/plans/:planId', element: <PlanRegisterRedirect />, preload: PlanRegisterRedirect.preload, ...PERIOD_ACCOUNTING_GATE },
  // page 10: the period page's gate has the page header; it refuses only users without the analysis screens, so no way on
  { path: '/plans/:planId/periods/:periodId/*', element: <PeriodPage />, preload: PeriodPage.preload, requires: 'canReachPeriodQuality', gateTitle: 'Production period', gateEyebrow: 'Production loss analysis' },
  { path: '/plans/:planId/periods/:periodId/adjustments/new', element: <ProposeAdjustment />, preload: ProposeAdjustment.preload, requires: 'canReachPeriodQuality', gateTitle: 'Propose an actuals adjustment', gateEyebrow: 'Production loss analysis' },
  { path: '/plans/:planId/periods/:periodId/dispositions/new', element: <RecordDisposition />, preload: RecordDisposition.preload, requires: 'canReachPeriodQuality', gateTitle: 'Record a product disposition', gateEyebrow: 'Production loss analysis' },
  // owner 8 Dec 2026: a period without a plan (a declared day, target from the OT feed) has its own page; same page and gates
  { path: '/periods/:periodId/*', element: <PeriodPage />, preload: PeriodPage.preload, requires: 'canReachPeriodQuality', gateTitle: 'Production period', gateEyebrow: 'Production loss analysis' },
  { path: '/periods/:periodId/adjustments/new', element: <ProposeAdjustment />, preload: ProposeAdjustment.preload, requires: 'canReachPeriodQuality', gateTitle: 'Propose an actuals adjustment', gateEyebrow: 'Production loss analysis' },
  { path: '/periods/:periodId/dispositions/new', element: <RecordDisposition />, preload: RecordDisposition.preload, requires: 'canReachPeriodQuality', gateTitle: 'Record a product disposition', gateEyebrow: 'Production loss analysis' },
  { path: '/month-close', element: <MonthClose />, preload: MonthClose.preload, ...PLANS_GATE },
  { path: '/my-queue', element: <MyQueue />, preload: MyQueue.preload },
  { path: '/measurement-uncertainty', element: <MeasurementUncertainty />, preload: MeasurementUncertainty.preload, ...PLANS_GATE },
  // owner 13 Dec 2026: New budget is its own sub page; writers only, refused under the section with the way back to the list
  { path: '/measurement-uncertainty/new', element: <NewUncertaintyBudget />, preload: NewUncertaintyBudget.preload, requires: 'canWriteUncertaintyBudgets', gateTitle: 'New budget', gateEyebrow: 'Daily operations', gateBack: { to: '/measurement-uncertainty', label: 'Measurement uncertainty' } },
];

export const PLANNING_ROUTES: readonly AppRoute[] = withGateEyebrow(planningRoutes, 'Configuration', SETUP_PATHS);
