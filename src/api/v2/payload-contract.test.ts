import { describe, expect, it } from 'vitest';
import { changeBodyOf, LIBRARIES, type CodeForm } from '@/features/codes-admin/model/code-fields';
import { EMPTY_FORM, toCreateBody, toPatchBody, type EventFormValues } from '@/features/event-hub/model/event-form';
import { FAILURE_FIELDS } from '@/features/event-hub/model/failure-form';
import { policyCreateBody, policyFormOf } from '@/features/finance/model/policy-form';
import type { LogicTreeNode } from '@/features/master-data/api/master-data-types';
import { assetBodyOf, assetDraftOf } from '@/features/master-data/assets/asset-form-model';
import { productChangeOf, productCreateOf, productDraftOf } from '@/features/master-data/products/product-form-model';
import { templateBodyOf } from '@/features/master-data/rca/template-form-model';
import { unitBodyOf } from '@/features/master-data/units/unit-form-model';
import { adjustmentBody, emptyAdjustment } from '@/features/plan-dashboard/model/adjustment-form';
import { initialLossAccountingForm, lossAccountingBody } from '@/features/settings/loss-accounting/loss-accounting-model';
import { dispositionBody, emptyDisposition } from '@/features/plan-dashboard/model/disposition-form';
import { rotationChangeBody, rotationEditValuesOf } from '@/features/plans-profiles-calendars/model/rotation-form';
import { initialPolicyForm, policyCreateBody as plantRuleBody, policyRejectBody } from '@/features/plant-policies/model/policy-form';
import { siteCreateOf } from '@/features/admin/plants/site-form-model';
import { calendarCreateBody, calendarPatchBody, newCalendarDraft, type CalendarDraft } from '@/features/plans-profiles-calendars/model/calendar-draft';
import { emptyPlanForm, planChangeBody, planCreateBody, planNewVersionBody, type PlanFormValues } from '@/features/plans-profiles-calendars/model/plan-form';
import { buildActionBody, EMPTY_ACTION_FORM } from '@/features/rca/model/action-form';
import { buildCauseBody } from '@/features/rca/model/cause-form';
import { emptyFlowRouteForm, flowRouteCreateBody } from '@/features/master-data/plant-flow/plant-flow-form-model';
import { actionTask } from '@/features/rca/model/task-payload';
import { EMPTY_TASK_FORM, toCreateTask, toUpdateTask } from '@/features/tasks/model/task-form';
import { contractProblems, queryProblems } from '@/test/openapi-contract';
import { calendarVersionListQuery } from './queries/calendars';
import { dictionaryListQuery } from './queries/failure-dictionary';
import type { CreateUnitCadenceBody } from './types/unit-cadence';

/**
 * Contract of the main command builders against `server/pro-act-backend/openapi/v2.json`: the global
 * ValidationPipe is `whitelist + forbidNonWhitelisted`, so a property the request schema does not declare
 * is a 400/422 "Some values were not accepted" in production. Each builder gets every optional input
 * filled, so every property it can send is checked.
 */
const TZ = 'Asia/Tehran';
const ID = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const codeForm: CodeForm = { name: 'Mechanical', description: 'd', category: 'Equipment', oeeComponent: 'availability', scheduleClass: 'unplanned', impactCodeId: ID(5) };
/** Every key of the cadence request body, the optional ones too. */
const cadenceRequest: Required<CreateUnitCadenceBody> = { unitId: ID(1), fromDate: '2026-11-04', grain: 'day', reason: 'Weigher faulty', untilDate: '2026-11-05', reviewItemId: ID(2) };
/** A calendar draft with every optional part filled (an exclusion, a reduced-hours holiday, an end date). */
const calendarDraft: CalendarDraft = {
  ...newCalendarDraft(TZ, '06:00'),
  effectiveFrom: '2026-11-01',
  effectiveTo: '2026-12-01',
  holidays: [{ date: '2026-11-10', name: 'Holiday', treatment: 'reduced', workingIntervals: [{ startLocal: '06:00', endLocal: '14:00' }] }],
  exclusions: [{ from: '2026-11-05T10:00', to: '2026-11-05T11:00', reason: 'screw change', kind: 'planned_shutdown' }],
};
const failure = Object.fromEntries(FAILURE_FIELDS.map((field) => [field, `${field} text`]));
/** A declared loss accounting policy with its accounting product: every key the draft builder sends. */
const lossPolicy = { lossBasis: 'declared', targetSource: 'declared', accountingProductId: ID(6), stopsCrossCheck: false, identityTolerance: 0.5 } as const;

const downtime: EventFormValues = {
  ...EMPTY_FORM,
  ...failure,
  unitId: ID(1),
  assetId: ID(2),
  startLocal: '2026-10-18T08:00',
  endLocal: '2026-10-18T09:30',
  physicalType: 'downtime',
  scheduleClass: 'unplanned',
  oeeComponent: 'availability',
  reasonCodeId: ID(3),
  investigationPending: true,
  description: 'Gearbox trip',
  impactMode: 'fractional',
  impactPercent: '25',
  originUnitId: ID(4),
  originAssetId: ID(5),
  plannedEndLocal: '2026-10-18T09:00',
  codingNote: 'Gearbox tripped twice',
  splitRows: [{ key: 0, reasonCodeId: ID(3), value: '60' }, { key: 1, reasonCodeId: ID(7), value: '40' }],
};

const quality: EventFormValues = { ...downtime, physicalType: 'quality_loss', quantity: '12.5', quantityUom: 't', dispositionClass: 'rework' };
/** 5.4: a declared production loss; the API requires the figures' unit */
const declaredLoss: EventFormValues = { ...downtime, physicalType: 'production_loss', declaredPlanned: '336', declaredActual: '321.4', declaredShortfall: '14.6', declaredStatus: 'CONFIRMED' };

const dirtyTree = [
  { id: 'n1', name: 'Drive', code: 'DRV', category: 'Equipment', note: 'v1', finding: true, type: 'legacy', level: 1, children: [{ id: 'n2', name: 'Bearing', code: 'BRG', category: 'Equipment', x: 10, y: 20 }] },
] as unknown as LogicTreeNode[];

const plan: PlanFormValues = {
  ...emptyPlanForm(),
  name: 'October',
  unitId: ID(1),
  scenarioId: ID(2),
  validFrom: '2026-10-01',
  validTo: '2026-11-01',
  headerTarget: '3000',
  slices: [{ productId: ID(3), campaignFrom: '2026-10-01', campaignTo: '2026-11-01', weight: '1', target: '3000' }],
  changeReason: 'Revised demand',
};
const period = { utcStart: '2026-10-18T04:30:00.000Z', utcEnd: '2026-10-18T16:30:00.000Z' };

const rotation = { pattern: { anchorDate: '2026-11-01', cycle: ['Day', null] }, effectiveFrom: '2026-11-10', effectiveTo: '2026-11-20', started: false };
const rotationEdit = { cycle: 'Day,Night,-', anchorDate: '2026-11-02', effectiveFrom: '2026-11-11', effectiveTo: '' };
/** The six plant-rule drafts of Plant settings (6.1c, work reminders 6.6), from stored bodies with legacy keys, with a note, a backdate and a unit where the kind takes one. */
function plantRuleCases() {
  const backdate = { effectiveFrom: '2026-11-01T00:00:00.000Z', backdateReason: 'Commissioning' };
  const rules = [
    { kind: 'month_close', route: '/api/v2/month-close-policies', unit: null, base: { quantitiesCloseWorkingDay: 4, financeSignOffWorkingDay: 5, blockOnOpenProposals: true, requireCertifiedDays: true, materiality: { enabled: true, thresholds: { t: 50 }, reviewerRoles: ['production_accountant'] }, weekendDays: [4, 5] } },
    { kind: 'reconciliation_sla', route: '/api/v2/reconciliation-sla-policies', unit: null, base: { submitWithinHours: 8, approveWithinHours: 24, resubmitWithinHours: 12, escalations: [{ afterHours: 48, role: 'production_accountant' }], rejectionEscalationCount: 3, rejectionEscalationRole: 'manager_approver' } },
    { kind: 'coverage_gate', route: '/api/v2/coverage-gate-policies', unit: ID(1), base: { requiredCoverageRatio: 0.98, allowProportionalEstimate: true, countApprovedSubstitutionsAsAccepted: true } },
    { kind: 'reconciliation_tolerance', route: '/api/v2/reconciliation-tolerance-policies', unit: ID(1), base: { mode: 'percent', value: 0.5, epsilon: 0.000001, allowUnaccountedClassification: true, unaccountedTargetOfShortfall: 0.02, submitGate: { mode: 'block', codedRatioTarget: 0.95 }, bridgeLimits: { absolute: 2.4, relative: 0.01, overLimit: 'refuse', uncertaintyBudgetId: ID(2) }, uncertaintyBudgetId: ID(3), reversibleKinds: ['availability'] } },
    { kind: 'oee_policy', route: '/api/v2/oee-core-policies', unit: ID(1), base: { plannedStopsInsideScheduleReduceAvailability: true, derateComponent: 'availability', overlapAllocation: 'first_out', microStopSeconds: 60, defaultLedgerView: 'plan' } },
    { kind: 'work_reminders', route: '/api/v2/work-reminder-policies', unit: null, base: { dueLeadDays: 1, overdueEscalateDays: 7, uncodedAgeHours: 4, uncodedEscalateHours: 24, longStopHours: 2, longStopEscalateHours: 8 } },
  ] as const;
  return rules.map(({ kind, route, unit, base }) => ({
    name: `plant rule draft: ${kind}`,
    route,
    method: 'post' as const,
    body: () => ({ ...plantRuleBody(kind, { ...initialPolicyForm(kind, base, unit), notes: 'HDPE rule' }), ...backdate }),
  }));
}

const CASES: ReadonlyArray<{ name: string; route: string; method: 'post' | 'put' | 'patch'; body: () => unknown }> = [
  { name: 'crew rotation change (every field, before the start)', route: '/api/v2/crew-rotations/{id}', method: 'patch', body: () => rotationChangeBody(rotation, rotationEdit) },
  { name: 'crew rotation change (end date of a started rotation)', route: '/api/v2/crew-rotations/{id}', method: 'patch', body: () => rotationChangeBody({ ...rotation, started: true }, { ...rotationEditValuesOf(rotation), effectiveTo: '2026-11-30' }) },
  { name: 'event create (downtime, failure detail)', route: '/api/v2/production-events', method: 'post', body: () => toCreateBody(downtime, TZ) },
  { name: 'event create (quality loss)', route: '/api/v2/production-events', method: 'post', body: () => toCreateBody(quality, TZ) },
  { name: 'event create (production loss, declared figures with their unit)', route: '/api/v2/production-events', method: 'post', body: () => toCreateBody(declaredLoss, TZ) },
  {
    name: 'event edit (every field changed, with a change reason)',
    route: '/api/v2/production-events/{id}',
    method: 'patch',
    body: () => toPatchBody({ ...EMPTY_FORM, unitId: ID(1), startLocal: '2026-10-18T07:00' }, { ...quality, changeReason: 'Operator note' }, TZ),
  },
  {
    name: 'event edit (split across several reasons, coding note)',
    route: '/api/v2/production-events/{id}',
    method: 'patch',
    body: () => toPatchBody(downtime, { ...downtime, splitEnabled: true, splitMode: 'minutes', codingNote: 'Gearbox tripped twice, belt slipped after' }, TZ),
  },
  { name: 'asset create', route: '/api/v2/assets', method: 'post', body: () => assetBodyOf({ ...assetDraftOf(null, ID(1)), code: 'P-101', name: 'Pump', description: 'd', manufacturer: 'm', model: 'x', serialNumber: 's', location: 'l' }) },
  { name: 'asset change', route: '/api/v2/assets/{id}', method: 'patch', body: () => assetBodyOf({ ...assetDraftOf(null, ID(1)), code: 'P-101', name: 'Pump' }) },
  // 6.5 (decision 23): a cost code carries no cost per hour; the reason code its defaults
  { name: 'cost code change', route: '/api/v2/impact-codes/{id}', method: 'put', body: () => changeBodyOf(LIBRARIES['impact-codes'], codeForm) },
  { name: 'reason code change', route: '/api/v2/reason-codes/{id}', method: 'put', body: () => changeBodyOf(LIBRARIES['reason-codes'], codeForm) },
  // P8 8.2c: the site dialog and the calendar draft send no time zone (the plant owns it)
  { name: 'site create', route: '/api/v2/sites', method: 'post', body: () => siteCreateOf({ name: ' North yard ' }) },
  { name: 'calendar version create', route: '/api/v2/calendar-versions', method: 'post', body: () => calendarCreateBody(calendarDraft, { siteId: ID(6), unitId: ID(1) }) },
  { name: 'calendar version change', route: '/api/v2/calendar-versions/{id}', method: 'patch', body: () => calendarPatchBody(calendarDraft) },
  { name: 'unit create', route: '/api/v2/units', method: 'post', body: () => unitBodyOf({ code: 'EXT1', name: 'Extruder 1', siteId: ID(6), description: 'd', countsInPlantTotal: false }) },
  // page 49: the availability is chosen on Create (Ask 49.2); 6.4c: no unit of measure or cost (profiles and valuation rates own them); 5.3a: family and spec
  { name: 'product create', route: '/api/v2/products', method: 'post', body: () => productCreateOf({ ...productDraftOf(null), code: 'HD1', name: 'HDPE', description: 'd', family: 'HDPE film', spec: 'MFI 0.3', availability: 'plant' }) },
  { name: 'product change', route: '/api/v2/products/{id}', method: 'patch', body: () => productChangeOf({ ...productDraftOf(null), code: 'HD1', name: 'HDPE', family: 'HDPE film', spec: 'MFI 0.3' }) },
  {
    name: 'RCA template (a stored tree read back with extra keys)',
    route: '/api/v2/rca-templates/{id}',
    method: 'patch',
    body: () => templateBodyOf({ name: 'Drive', category: 'Equipment', description: '', checklistIds: [ID(9)], logicTree: dirtyTree }),
  },
  {
    name: 'valuation policy with a commissioning backdate',
    route: '/api/v2/valuation-policies',
    method: 'post',
    body: () => policyCreateBody({ ...policyFormOf(null), backdate: { effectiveFrom: '2026-01-01T00:00:00.000Z', reason: 'Commissioning' }, restateApproved: true, notes: 'n' }),
  },
  {
    name: 'RCA action',
    route: '/api/v2/rcas/{id}/actions',
    method: 'post',
    body: () =>
      buildActionBody(
        { ...EMPTY_ACTION_FORM, title: 'Replace bearing', ownerId: ID(1), actionType: 'repair', dueDate: '2026-10-30', windowStart: '2026-11-01', windowEnd: '2026-12-01', baselineMetric: 'recurrences', baselineDays: '90', claimed: '1000', claimedCurrency: 'USD', recommendationId: 'rec-1', verificationMethod: 'Inspection', verifierId: ID(2) },
        TZ,
      ),
  },
  { name: 'RCA cause', route: '/api/v2/rcas/{id}/causes', method: 'post', body: () => buildCauseBody({ kind: 'root', causeCodeId: ID(3), statement: 'Lubrication missed', evidenceIds: ['ev-1'], nodeIds: ['n1'] }) },
  {
    name: 'task create',
    route: '/api/v2/tasks',
    method: 'post',
    body: () => toCreateTask({ ...EMPTY_TASK_FORM, title: 'Check', description: 'd', assigneeId: ID(1), priority: 'High', status: 'Open', dueDate: '2026-10-30', linkType: 'RCA', linkId: ID(2) }, (day) => `${day}T20:30:00.000Z`),
  },
  {
    name: 'task change',
    route: '/api/v2/tasks/{id}',
    method: 'patch',
    body: () => toUpdateTask({ ...EMPTY_TASK_FORM, title: 'New', description: 'd', assigneeId: ID(3), priority: 'High', status: 'In Progress', dueDate: '2026-10-30' }, { ...EMPTY_TASK_FORM, linkType: 'RCA', linkId: ID(2) }, (day) => `${day}T20:30:00.000Z`),
  },
  { name: 'plan create', route: '/api/v2/production-plans', method: 'post', body: () => planCreateBody(plan, TZ) },
  { name: 'plan version edit', route: '/api/v2/production-plans/{id}/versions/{version}', method: 'patch', body: () => planChangeBody(plan, TZ) },
  { name: 'plan new version (with its change reason)', route: '/api/v2/production-plans/{id}/versions', method: 'post', body: () => planNewVersionBody(plan, TZ) },
  {
    name: 'actuals adjustment',
    route: '/api/v2/actuals/adjustments',
    method: 'post',
    body: () => adjustmentBody({ ...emptyAdjustment(ID(1)), quantity: '-5', reason: 'Weighbridge', evidenceRef: 'T-1', windowFrom: period.utcStart, windowTo: period.utcEnd }),
  },
  {
    name: 'lot disposition (recovery correction)',
    route: '/api/v2/lot-dispositions',
    method: 'post',
    body: () =>
      dispositionBody(
        { ...emptyDisposition(period, ID(2)), lotCode: 'L-1', quantity: '4', labReleasedAt: period.utcEnd, evidenceRef: 'Lab 7', reason: 'Off spec', recovery: true, recoveryOfId: ID(3), supersedesId: ID(4) },
        { unitId: ID(1), uom: 't' },
      ),
  },
  ...plantRuleCases(),
  { name: 'plant rule reject', route: '/api/v2/policy-versions/{id}/reject', method: 'post', body: () => policyRejectBody('Wrong deadline') },
  { name: 'PLA cadence request (P4 4.2a)', route: '/api/v2/unit-period-grains', method: 'post', body: () => cadenceRequest },
  {
    name: 'flow route create (7.7b: feed share and buffer refill rate)',
    route: '/api/v2/flow-routes',
    method: 'post',
    body: () =>
      flowRouteCreateBody(
        { ...emptyFlowRouteForm(), fromUnitId: ID(1), toUnitId: ID(2), bufferName: 'Silo S-1', usableInventory: '28', drawRatePerHour: '28', refillRatePerHour: '14', feedShare: '0.5', effectiveFrom: '2026-10-01T06:00' },
        TZ,
      ),
  },
  { name: 'unit go-live (7.8: the hook sends an empty body, live from now)', route: '/api/v2/units/{id}/go-live', method: 'post', body: () => ({}) },
  { name: 'PLA cadence reject', route: '/api/v2/unit-period-grains/requests/{requestId}/reject', method: 'post', body: () => ({ reason: 'not needed' }) },
  { name: 'loss accounting draft (P4 4.2b: no grain, no accounting unit)', route: '/api/v2/loss-accounting/versions', method: 'post', body: () => lossAccountingBody(initialLossAccountingForm(lossPolicy), lossPolicy) },
  { name: 'task of an RCA action', route: '/api/v2/tasks', method: 'post', body: () => actionTask({ id: ID(1), title: 'Case' }, { id: ID(2), title: 'Action', ownerId: ID(3), dueDate: '2026-10-30T00:00:00.000Z' }, ID(4)) },
];

describe('command payloads match the OpenAPI v2 request schemas', () => {
  it.each(CASES)('$name', ({ route, method, body }) => {
    expect(contractProblems(route, method, body())).toEqual([]);
  });

  it('USD only (owner decision 9): the policy body sends ["USD"]; an FX field of versions 1–3 breaks the contract', () => {
    const body = policyCreateBody(policyFormOf(null));
    expect(body.reportingCurrencies).toEqual(['USD']);
    expect(contractProblems('/api/v2/valuation-policies', 'post', { ...body, fxPolicy: 'snapshot' })).toEqual([
      'body.fxPolicy is not declared (the server answers "property fxPolicy should not exist")',
    ]);
  });

  it('a loss accounting draft with grain or accountingUnitId breaks the contract (P4 4.2b)', () => {
    expect(contractProblems('/api/v2/loss-accounting/versions', 'post', { ...lossAccountingBody(initialLossAccountingForm(lossPolicy), lossPolicy), grain: 'day', accountingUnitId: ID(1) })).toEqual([
      'body.grain is not declared (the server answers "property grain should not exist")',
      'body.accountingUnitId is not declared (the server answers "property accountingUnitId should not exist")',
    ]);
  });

  it('a new plan version without its change reason breaks the contract (UI review 35.10, owner D25)', () => {
    const { changeReason: _dropped, ...withoutReason } = planNewVersionBody(plan, TZ);
    expect(contractProblems('/api/v2/production-plans/{id}/versions', 'post', withoutReason)).toEqual(['body.changeReason is required']);
  });

  it('a calendar version or a site naming a time zone breaks the contract (P8 8.2c: the plant owns it)', () => {
    const undeclared = ['body.timezone is not declared (the server answers "property timezone should not exist")'];
    expect(contractProblems('/api/v2/calendar-versions', 'post', { ...calendarCreateBody(calendarDraft, {}), timezone: TZ })).toEqual(undeclared);
    expect(contractProblems('/api/v2/sites', 'post', { name: 'North yard', timezone: TZ })).toEqual(undeclared);
  });

  it('the check itself catches an undeclared property and a missing required one', () => {
    const problems = contractProblems('/api/v2/assets', 'post', { code: 'A', name: 'B', rowVersion: 3 });
    expect(problems).toEqual([
      'body.rowVersion is not declared (the server answers "property rowVersion should not exist")',
      'body.unitId is required',
    ]);
    expect(contractProblems('/api/v2/rca-templates/{id}', 'patch', { logicTree: dirtyTree })).toEqual([
      'body.logicTree[0].type is not declared (the server answers "property type should not exist")',
      'body.logicTree[0].level is not declared (the server answers "property level should not exist")',
      'body.logicTree[0].children[0].x is not declared (the server answers "property x should not exist")',
      'body.logicTree[0].children[0].y is not declared (the server answers "property y should not exist")',
    ]);
  });
});

// SETUP_UX_FIXES Phase 5: server-paged lists send only the query parameters their GET declares
describe('list queries match the OpenAPI v2 query parameters', () => {
  it('failure dictionary table: search, list and equipment class', () => {
    const query = dictionaryListQuery({ q: 'pump', kind: 'failure_mode', equipmentClass: 'PU' });
    expect(query).toEqual({ sort: 'code', q: 'pump', kinds: ['failure_mode'], equipmentClass: 'PU' });
    expect(queryProblems('/api/v2/failure-dictionary', { ...query, limit: 20, cursor: 'c' })).toEqual([]);
  });

  it('calendar versions: a unit override, or the site calendar without overrides', () => {
    expect(queryProblems('/api/v2/calendar-versions', calendarVersionListQuery({ unitId: ID(1) }))).toEqual([]);
    expect(calendarVersionListQuery({ siteId: ID(2) })).toEqual({ siteId: ID(2), siteOnly: true });
    expect(queryProblems('/api/v2/calendar-versions', calendarVersionListQuery({ siteId: ID(2) }))).toEqual([]);
  });

  it('the check itself catches an undeclared query parameter', () => {
    expect(queryProblems('/api/v2/calendar-versions', { siteId: ID(2), sitesOnly: true })).toEqual([
      'query.sitesOnly is not declared (the server answers "property sitesOnly should not exist")',
    ]);
  });
});
