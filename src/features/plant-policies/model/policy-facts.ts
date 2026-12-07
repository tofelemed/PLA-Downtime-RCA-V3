import type { PlantPolicyKind } from '@/api/v2/types/plant-policies';
import { roleLabel } from '@/features/ux-kit/labels';
import { type Body, booleanAt, escalationsAt, materialityAt, numberAt, objectAt, percentOf, stringAt } from './policy-body';
import { bridgeLimitsAt, gateAt, type GateView } from './policy-form-engine';

export type PolicyFact = readonly [term: string, value: string];
/** A number in the plant's digits, as stored (no padding, no rounding beyond float noise). */
export type NumberText = (value: number) => string;

const workingDay = (n: number | null, num: NumberText) => (n === null ? 'Not set' : `Working day ${num(n)}`);
const hours = (n: number | null, num: NumberText) => (n === null ? 'Not set' : `${num(n)} h`);
const percent = (share: number | null, num: NumberText) => (share === null ? 'Not set' : `${num(percentOf(share))} %`);
const yesNo = (value: boolean, yes: string, no: string) => (value ? yes : no);

function monthCloseFacts(body: Body, num: NumberText): PolicyFact[] {
  const materiality = materialityAt(body);
  const thresholds = Object.entries(materiality.thresholds).map(([uom, quantity]) => `${num(quantity)} ${uom}`);
  const reviewers = materiality.reviewerRoles.map(roleLabel).join(', ');
  return [
    ['Quantities close', workingDay(numberAt(body, 'quantitiesCloseWorkingDay'), num)],
    ['Finance sign-off', workingDay(numberAt(body, 'financeSignOffWorkingDay'), num)],
    ['Open change proposals', yesNo(booleanAt(body, 'blockOnOpenProposals', true), 'Block the close', 'Do not block the close')],
    ['Certified days', yesNo(booleanAt(body, 'requireCertifiedDays', false), 'Every day certified before the close', 'Not required')],
    ['Materiality review', materiality.enabled ? `From ${thresholds.join(', ') || 'no threshold'} · ${reviewers}` : 'Off'],
  ];
}

function slaFacts(body: Body, num: NumberText): PolicyFact[] {
  const steps = escalationsAt(body).map((step) => `${num(step.afterHours)} h → ${roleLabel(step.role)}`);
  const count = numberAt(body, 'rejectionEscalationCount');
  const role = stringAt(body, 'rejectionEscalationRole');
  return [
    ['Submit within', hours(numberAt(body, 'submitWithinHours'), num)],
    ['Approve within', hours(numberAt(body, 'approveWithinHours'), num)],
    ['Resubmit within', hours(numberAt(body, 'resubmitWithinHours'), num)],
    ['Escalation', steps.join(' · ') || 'None'],
    ['Repeated rejection', count === null ? 'Not set' : `Rejection ${num(count)} → ${roleLabel(role)}`],
  ];
}

function coverageFacts(body: Body, num: NumberText): PolicyFact[] {
  return [
    ['Required coverage', percent(numberAt(body, 'requiredCoverageRatio'), num)],
    ['Proportional estimate', yesNo(booleanAt(body, 'allowProportionalEstimate', true), 'Allowed below the coverage', 'Not allowed')],
    ['Approved substitutions', yesNo(booleanAt(body, 'countApprovedSubstitutionsAsAccepted', true), 'Count as accepted measurement', 'Do not count')],
  ];
}

const gateText = (gate: GateView, num: NumberText) => `${gate.mode === 'block' ? 'Block' : 'Warn'} below ${percent(gate.codedRatioTarget, num)} coded`;

function toleranceText(body: Body, num: NumberText): string {
  const value = numberAt(body, 'value') ?? 0;
  const mode = stringAt(body, 'mode');
  if (mode === 'percent') return `${num(value)} % of the plan target`;
  if (mode === 'absolute') return `${num(value)} in the slice unit of measure`;
  return 'Zero';
}

function bridgeText(body: Body, num: NumberText): string {
  const limits = bridgeLimitsAt(body);
  const parts = [limits.absolute === null ? null : `${num(limits.absolute)} quantity`, limits.relative === null ? null : `${percent(limits.relative, num)} of the plan`].filter(Boolean);
  if (parts.length === 0) return 'No limit';
  return `Above ${parts.join(' or ')} → ${limits.overLimit === 'refuse' ? 'refused' : 'second review'}`;
}

function toleranceFacts(body: Body, num: NumberText): PolicyFact[] {
  const target = numberAt(body, 'unaccountedTargetOfShortfall');
  return [
    ['Approval tolerance', toleranceText(body, num)],
    ['Unaccounted classification', yesNo(booleanAt(body, 'allowUnaccountedClassification', false), 'Allowed at approval', 'Not allowed')],
    ['Unaccounted target', target === null ? 'No target' : `${percent(target, num)} of the shortfall`],
    ['Shift coding gate', gateText(gateAt(body, 'submitGate'), num)],
    ['Day coding gate', gateText(gateAt(body, 'dayGate'), num)],
    ['Bridge limits', bridgeText(body, num)],
  ];
}

function oeeFacts(body: Body): PolicyFact[] {
  return [
    ['Planned stops in the schedule', yesNo(booleanAt(body, 'plannedStopsInsideScheduleReduceAvailability', true), 'Reduce availability', 'Do not reduce availability')],
    ['Rate derate counts against', stringAt(body, 'derateComponent') === 'availability' ? 'Availability' : 'Performance'],
    ['Overlapping stops', stringAt(body, 'overlapAllocation') === 'equal_share' ? 'Shared equally' : 'First out takes the time'],
  ];
}

function rcaFacts(body: Body, num: NumberText): PolicyFact[] {
  const seconds = numberAt(body, 'durationThresholdSeconds');
  const share = numberAt(body, 'lostQuantityShareOfDailyPlan');
  const count = numberAt(body, 'repeatCount');
  const days = numberAt(body, 'repeatWindowDays');
  const cumulative = objectAt(body, 'cumulative');
  const downtime = numberAt(cumulative, 'downtimeSeconds');
  const windowDays = numberAt(cumulative, 'windowDays');
  return [
    ['Long stop', seconds ? `${num(seconds / 3600)} h or longer` : 'Off'],
    ['Lost quantity', share === null ? 'Off' : `${percent(share, num)} of the daily plan or more`],
    ['Repeat', count === null || days === null ? 'Not set' : `${num(count)} in ${num(days)} days`],
    ['Cumulative downtime', downtime === null || windowDays === null ? 'Off' : `${num(downtime / 3600)} h in ${num(windowDays)} days`],
    ['When a trigger fires', stringAt(body, 'autoCreate') === 'create' ? 'Open an investigation' : 'Recommend an investigation'],
  ];
}

const days = (n: number, num: NumberText) => `${num(n)} ${n === 1 ? 'day' : 'days'}`;
const daysOr = (n: number | null, num: NumberText, text: (d: string) => string) => (n === null ? 'Not set' : text(days(n, num)));
/** "After 2 h, escalate after 8 h": a reminder level and its escalation. */
function levelsText(first: number | null, then: number | null, num: NumberText): string {
  return first === null || then === null ? 'Not set' : `After ${num(first)} h, escalate after ${num(then)} h`;
}

function reminderFacts(body: Body, num: NumberText): PolicyFact[] {
  return [
    ['Due soon', daysOr(numberAt(body, 'dueLeadDays'), num, (d) => `${d} before the due date`)],
    ['Overdue escalation', daysOr(numberAt(body, 'overdueEscalateDays'), num, (d) => `After ${d} overdue`)],
    ['Uncoded stop', levelsText(numberAt(body, 'uncodedAgeHours'), numberAt(body, 'uncodedEscalateHours'), num)],
    ['Long stop', levelsText(numberAt(body, 'longStopHours'), numberAt(body, 'longStopEscalateHours'), num)],
  ];
}

/** A rule body as facts in plain words; each fact once, nothing worked out here. */
export function policyFacts(kind: PlantPolicyKind, body: Body, num: NumberText): PolicyFact[] {
  switch (kind) {
    case 'month_close':
      return monthCloseFacts(body, num);
    case 'reconciliation_sla':
      return slaFacts(body, num);
    case 'coverage_gate':
      return coverageFacts(body, num);
    case 'reconciliation_tolerance':
      return toleranceFacts(body, num);
    case 'oee_policy':
      return oeeFacts(body);
    case 'rca_policy':
      return rcaFacts(body, num);
    case 'work_reminders':
      return reminderFacts(body, num);
  }
}
