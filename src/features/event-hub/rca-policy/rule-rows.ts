import { type DigitSystem, localizeNumber } from '@/lib/dates';
import { formatDecimal } from '@/features/ux-kit/format/decimal';
import { humanize, labelOf } from '@/features/ux-kit/labels';
import { RCA_CONSEQUENCE_LABELS } from '@/features/ux-kit/labels/rca-labels';
import type { RcaPolicyVersion } from './rca-policy-api';
import { ANALYSIS_METHOD_LABELS, CONSEQUENCE_CLASSES, DEFAULT_MINIMUM_COVERAGE, rootCauseEvidenceBlockFrom } from './rca-policy-rules-draft';

export type RuleKey = 'effectiveness' | 'fmea' | 'fiveWhy' | 'methods' | 'rootCauseEvidence';

/** One row of the Investigation rules card; the FMEA and methods rows add their tables under the lines. */
export interface RuleRow {
  key: RuleKey;
  label: string;
  lines: string[];
}

/** A consequence class's methods and team size (ruling 7). */
export interface MethodRow {
  cls: string;
  label: string;
  /** groups joined "Timeline + (Fishbone or Logic tree)" */
  methods: string;
  team: string;
}

/** One FMEA priority rule as stored (Ask 2). */
export interface PriorityRow {
  key: string;
  priority: string;
  severity: string;
  occurrence: string;
  detection: string;
}

const number = (value: number, digits?: DigitSystem) => formatDecimal(String(value), 0, digits);

/** A share as a percent, whole when it is whole ("50 %", "97.5 %"). */
function wholePercent(share: number, digits?: DigitSystem): string {
  const value = Math.round(share * 1000) / 10;
  return localizeNumber(`${formatDecimal(String(value), Number.isInteger(value) ? 0 : 1)} %`, digits);
}

function effectivenessLines(policy: RcaPolicyVersion, digits?: DigitSystem): string[] {
  const rules = policy.effectiveness;
  const coverage = rules.minimumCoverage ?? DEFAULT_MINIMUM_COVERAGE;
  const main = [
    `Baseline ${number(rules.baselineLookbackDays, digits)} days before the action`,
    `at least ${number(rules.minExposureHours, digits)} run hours after`,
    `${wholePercent(rules.requiredReduction, digits)} fewer same-mode incidents per run hour`,
    `a verdict needs ${wholePercent(coverage, digits)} state-data coverage`,
    `review after ${number(rules.reviewDays, digits)} days`,
  ].join(' · ');
  if (rules.zeroRepeatClasses.length === 0) return [main];
  const classes = rules.zeroRepeatClasses.map((cls) => labelOf(RCA_CONSEQUENCE_LABELS, cls)).join(', ');
  return [main, `Any repeat is not effective for: ${classes}`];
}

function fmeaLine(policy: RcaPolicyVersion, digits?: DigitSystem): string {
  const { method, rpnThreshold, severityReview } = policy.fmea;
  return `${method === 'rpn' ? 'RPN' : 'Action priority'} · an action from RPN ${number(rpnThreshold, digits)} or severity ${number(severityReview, digits)}+`;
}

function fiveWhyLine(policy: RcaPolicyVersion, digits?: DigitSystem): string {
  const rules = policy.fiveWhy;
  const parts = [
    `${number(rules.guidelineLevels, digits)} levels as guidance, at least ${number(rules.minLevels, digits)}`,
    rules.evidencePerLevel ? 'evidence on every level' : 'evidence not required on every level',
  ];
  if (rules.unsupportedRootCauses.length > 0) parts.push(`not accepted alone: ${rules.unsupportedRootCauses.join(', ')}`);
  return parts.join(' · ');
}

/** The label of the D12 rule row (owner 15 Dec 2026). */
export const ROOT_CAUSE_EVIDENCE_LABEL = 'Root cause without evidence';

/** P03 D12 in words: "blocks from Significant", or "advice only" (a version without the rule reads the default). */
export function rootCauseEvidenceText(policy: Pick<RcaPolicyVersion, 'rootCauseEvidence'>): string {
  const from = rootCauseEvidenceBlockFrom(policy);
  return from ? `blocks from ${labelOf(RCA_CONSEQUENCE_LABELS, from)}` : 'advice only';
}

const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Effectiveness, FMEA, 5-Why, the methods and the D12 evidence rule, one row each (ruling 7; the labels "Effectiveness" and "Methods by consequence" stay). */
export function ruleRows(policy: RcaPolicyVersion, digits?: DigitSystem): RuleRow[] {
  return [
    { key: 'effectiveness', label: 'Effectiveness', lines: effectivenessLines(policy, digits) },
    { key: 'fmea', label: 'FMEA', lines: [fmeaLine(policy, digits)] },
    { key: 'fiveWhy', label: '5-Why', lines: [fiveWhyLine(policy, digits)] },
    { key: 'methods', label: 'Methods by consequence', lines: [] },
    { key: 'rootCauseEvidence', label: ROOT_CAUSE_EVIDENCE_LABEL, lines: [sentence(rootCauseEvidenceText(policy))] },
  ];
}

/** One label + value row of a rule card (owner 14 Dec 2026: long setting cards as label + value rows). */
export interface PolicyFact {
  label: string;
  value: string;
}

const days = (count: number, digits?: DigitSystem) => `${number(count, digits)} ${count === 1 ? 'day' : 'days'}`;

/** The Effectiveness card: how an action's effect is judged (SME CA2 / CA3), one value per row. */
export function effectivenessFacts(policy: RcaPolicyVersion, digits?: DigitSystem): PolicyFact[] {
  const rules = policy.effectiveness;
  const classes = rules.zeroRepeatClasses.map((cls) => labelOf(RCA_CONSEQUENCE_LABELS, cls)).join(', ');
  return [
    { label: 'Baseline lookback', value: `${days(rules.baselineLookbackDays, digits)} before the action` },
    { label: 'Minimum run hours after the action', value: `${number(rules.minExposureHours, digits)} h` },
    { label: 'Required reduction', value: `${wholePercent(rules.requiredReduction, digits)} fewer same-mode incidents per run hour` },
    { label: 'State-data coverage for a verdict', value: `At least ${wholePercent(rules.minimumCoverage ?? DEFAULT_MINIMUM_COVERAGE, digits)}` },
    { label: 'Review checkpoint', value: `${days(rules.reviewDays, digits)} after the action` },
    { label: 'Any repeat is not effective for', value: classes || 'None' },
  ];
}

/** The 5-Why card (SME CA6). */
export function fiveWhyFacts(policy: RcaPolicyVersion, digits?: DigitSystem): PolicyFact[] {
  const rules = policy.fiveWhy;
  return [
    { label: 'Guideline levels', value: number(rules.guidelineLevels, digits) },
    { label: 'Minimum levels', value: number(rules.minLevels, digits) },
    { label: 'Evidence on every level', value: rules.evidencePerLevel ? 'Required' : 'Not required' },
    { label: 'Not accepted alone as a root cause', value: rules.unsupportedRootCauses.join(', ') || 'None' },
  ];
}

/** The D12 row of the Methods card, under the methods table: "Blocks from Significant" or "Advice only". */
export function rootCauseEvidenceFacts(policy: RcaPolicyVersion): PolicyFact[] {
  return [{ label: ROOT_CAUSE_EVIDENCE_LABEL, value: sentence(rootCauseEvidenceText(policy)) }];
}

/** The FMEA card (SME CA5); its priority rules are the table under the rows. */
export function fmeaFacts(policy: RcaPolicyVersion, digits?: DigitSystem): PolicyFact[] {
  const { method, rpnThreshold, severityReview } = policy.fmea;
  return [
    { label: 'Method', value: method === 'rpn' ? 'RPN' : 'Action priority' },
    { label: 'RPN needing action', value: `From ${number(rpnThreshold, digits)}` },
    { label: 'Severity needing review', value: `From ${number(severityReview, digits)}` },
  ];
}

const methodName = (key: string) => labelOf(ANALYSIS_METHOD_LABELS, key);

/** "Timeline + (Fishbone or Logic tree)": brackets only around a choice that sits beside other groups. */
function groupsText(groups: readonly (readonly string[])[]): string {
  const alone = groups.length === 1;
  return groups.map((group) => {
    const names = group.map(methodName).join(' or ');
    return alone || group.length === 1 ? names : `(${names})`;
  }).join(' + ');
}

const classOrder = (cls: string) => {
  const index = CONSEQUENCE_CLASSES.findIndex((known) => known === cls);
  return index < 0 ? CONSEQUENCE_CLASSES.length : index;
};

/** The methods table: one row per class the version sets, from Minor to Critical. */
export function methodRows(policy: RcaPolicyVersion, digits?: DigitSystem): MethodRow[] {
  return Object.entries(policy.investigation)
    .sort(([a], [b]) => classOrder(a) - classOrder(b))
    .map(([cls, tier]) => ({ cls, label: labelOf(RCA_CONSEQUENCE_LABELS, cls), methods: groupsText(tier.methodGroups), team: number(tier.minTeamMembers, digits) }));
}

/** The FMEA priority rules in their stored order (Ask 2). */
export function priorityRows(policy: RcaPolicyVersion, digits?: DigitSystem): PriorityRow[] {
  return policy.fmea.priorityRules.map((rule, index) => ({
    key: String(index),
    priority: humanize(rule.priority),
    severity: number(rule.severityMin, digits),
    occurrence: number(rule.occurrenceMin, digits),
    detection: number(rule.detectionMin, digits),
  }));
}
