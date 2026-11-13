import { type DigitSystem, localizeNumber } from '@/lib/dates';
import { formatCurrencyAmount } from '@/features/display-currency/money-format';
import { TRIGGER_LABELS } from '@/features/rca/model/trigger-detail';
import { isBuiltInDefaultStart } from '@/features/ux-kit/format/built-in-default';
import { formatDecimal } from '@/features/ux-kit/format/decimal';
import { plural } from '@/features/ux-kit/format/plural';
import { labelOf } from '@/features/ux-kit/labels';
import { RCA_CONSEQUENCE_LABELS } from '@/features/ux-kit/labels/rca-labels';
import type { RcaPolicyVersion, RcaRepeatMatch } from './rca-policy-api';
import { ANALYSIS_METHOD_LABELS } from './rca-policy-rules-draft';

/** The server's coverage default for versions written before the rule existed. */
const DEFAULT_MINIMUM_COVERAGE = 0.95;

export const REPEAT_MATCH_LABELS: Readonly<Record<RcaRepeatMatch, string>> = {
  asset: 'the same asset (any failure mode)',
  asset_and_mode: 'the same asset and failure mode',
  asset_mode_and_mechanism: 'the same asset, failure mode and mechanism',
};

/** Numbers of the policy text in the plant's digits (`system`); identifiers (criticalities, codes) stay as they are. */
const percent = (share: number, system?: DigitSystem) => localizeNumber(`${formatDecimal(String(share * 100), 1)} %`, system);
const number = (value: number, system?: DigitSystem, fractionDigits = 0) => formatDecimal(String(value), fractionDigits, system);

/** The any-of triggers of a version in plain words (SME D17 / CA8). */
export function triggerText(policy: RcaPolicyVersion, duration: (seconds: number) => string, digits?: DigitSystem): string {
  const parts = [
    policy.durationThresholdSeconds > 0
      ? `unplanned stops from ${duration(policy.durationThresholdSeconds)}`
      : 'no duration trigger',
    policy.lostQuantityShareOfDailyPlan === null
      ? 'no lost-quantity trigger'
      : `approved lost quantity from ${percent(policy.lostQuantityShareOfDailyPlan, digits)} of the daily plan`,
    `${number(policy.repeatCount, digits)} incidents of ${REPEAT_MATCH_LABELS[policy.repeatMatch]} in ${number(policy.repeatWindowDays, digits)} days`,
    policy.cumulative
      ? `${duration(policy.cumulative.downtimeSeconds)} same-mode downtime in ${number(policy.cumulative.windowDays, digits)} days`
      : 'no cumulative trigger',
    policy.costThreshold === null || !policy.costCurrency
      ? 'no money limit'
      : `approved value from ${formatCurrencyAmount(String(policy.costThreshold), policy.costCurrency, digits)}`,
  ];
  return parts.join(' · ');
}

/** Critical assets and the safety override in plain words. */
export function overrideText(policy: RcaPolicyVersion, digits?: DigitSystem): string {
  const { criticalities, thresholdFactor } = policy.criticalAssets;
  const critical = criticalities.length
    ? `assets with criticality ${criticalities.join(', ')}: production thresholds × ${number(thresholdFactor, digits, 2)}`
    : 'no critical-asset rule';
  const markers = [...policy.consequence.solTypes, ...policy.consequence.severities];
  const safety = markers.length ? `always triggers on ${markers.join(', ')}` : 'no consequence override';
  return `${critical} · ${safety}`;
}

/** The workflow rules of the version (read-only on this page; SME CA2–CA7). */
export function ruleFacts(policy: RcaPolicyVersion, digits?: DigitSystem): Array<{ label: string; value: string }> {
  const { effectiveness, fmea, fiveWhy, investigation } = policy;
  const method = (key: string) => labelOf(ANALYSIS_METHOD_LABELS, key);
  const tiers = Object.entries(investigation)
    .map(([name, tier]) => `${labelOf(RCA_CONSEQUENCE_LABELS, name)}: ${tier.methodGroups.map((group) => group.map(method).join(' or ')).join(' + ')} (team ≥ ${number(tier.minTeamMembers, digits)})`)
    .join('; ');
  const coverage = effectiveness.minimumCoverage ?? DEFAULT_MINIMUM_COVERAGE;
  return [
    {
      label: 'Effectiveness',
      value: `baseline ${number(effectiveness.baselineLookbackDays, digits)} days before the action; at least ${number(effectiveness.minExposureHours, digits)} run hours after; ${percent(effectiveness.requiredReduction, digits)} fewer same-mode incidents per run hour; a verdict needs at least ${percent(coverage, digits)} state-data coverage; review after ${number(effectiveness.reviewDays, digits)} days`,
    },
    {
      label: 'FMEA',
      value: `${fmea.method === 'rpn' ? 'RPN' : 'action priority'}; action from RPN ${number(fmea.rpnThreshold, digits)} or severity ${number(fmea.severityReview, digits)}+; ${number(fmea.priorityRules.length, digits)} priority rules`,
    },
    {
      label: '5-Why',
      value: `${number(fiveWhy.guidelineLevels, digits)} levels as guidance; evidence for every answer${fiveWhy.evidencePerLevel ? ' required' : ''}; not accepted alone: ${fiveWhy.unsupportedRootCauses.join(', ')}`,
    },
    { label: 'Methods by consequence', value: tiers },
  ];
}

/** What a firing does, as the version says it (kept words: "Recommend an investigation" / "Open an investigation"). */
export const AUTO_LABELS: Readonly<Record<RcaPolicyVersion['autoCreate'], string>> = {
  recommend: 'Recommend an investigation',
  create: 'Open an investigation',
};

/** The plant's duration words and digits for the policy rows. */
export interface PolicyFormat {
  duration: (seconds: number) => string;
  digits?: DigitSystem;
}

export type TriggerKey = 'duration' | 'quantity' | 'repeat' | 'cumulative' | 'cost' | 'consequence' | 'critical' | 'auto';

/** One rule of the Triggers card: its recommendation name, its value in words, the short form of a history line. */
export interface TriggerRow {
  key: TriggerKey;
  label: string;
  value: string;
  /** the value of a history line ("2 h", "3 in 30 days") */
  short: string;
  /** one muted line under the value */
  sub?: string;
  /** the rule is switched off: the value reads "Off" */
  off: boolean;
}

/** The bad-actor rule's name on this page and page 21 (ruling 5). */
const BAD_ACTOR_TRIGGER = 'Bad-actor trigger';
const OFF = 'Off';

const onRow = (key: TriggerKey, label: string, value: string, short = value): TriggerRow => ({ key, label, value, short, off: false });
const offRow = (key: TriggerKey, label: string): TriggerRow => ({ key, label, value: OFF, short: OFF, off: true });
const days = (count: number, digits?: DigitSystem) => plural(count, 'day', 'days', (value) => number(value, digits));

type RowOf = (policy: RcaPolicyVersion, format: PolicyFormat) => TriggerRow;

const durationRow: RowOf = (policy, { duration }) => {
  if (policy.durationThresholdSeconds <= 0) return offRow('duration', TRIGGER_LABELS.duration);
  const length = duration(policy.durationThresholdSeconds);
  return onRow('duration', TRIGGER_LABELS.duration, `An unplanned stop of ${length} or longer`, length);
};

const quantityRow: RowOf = (policy, { digits }) => {
  if (policy.lostQuantityShareOfDailyPlan === null) return offRow('quantity', TRIGGER_LABELS.quantity);
  const share = percent(policy.lostQuantityShareOfDailyPlan, digits);
  return onRow('quantity', TRIGGER_LABELS.quantity, `Approved lost quantity of one stop from ${share} of the unit’s daily plan`, `${share} of the daily plan`);
};

const repeatRow: RowOf = (policy, { digits }) => {
  const count = plural(policy.repeatCount, 'incident', 'incidents', (value) => number(value, digits));
  const within = days(policy.repeatWindowDays, digits);
  const short = `${number(policy.repeatCount, digits)} in ${within}`;
  return onRow('repeat', TRIGGER_LABELS.repeat, `${count} of ${REPEAT_MATCH_LABELS[policy.repeatMatch]} within ${within}`, short);
};

const cumulativeRow: RowOf = (policy, { duration, digits }) => {
  if (!policy.cumulative) return offRow('cumulative', BAD_ACTOR_TRIGGER);
  const limit = duration(policy.cumulative.downtimeSeconds);
  const within = days(policy.cumulative.windowDays, digits);
  const row = onRow('cumulative', BAD_ACTOR_TRIGGER, `${limit} of same-mode unplanned downtime on one asset within ${within}`, `${limit} in ${within}`);
  return { ...row, sub: `Recommendations name it “${TRIGGER_LABELS.cumulative}”` };
};

/** The money limit; the server withholds it (absent) from roles without money, who get no row at all (ruling 6). */
const costRow: RowOf = (policy, { digits }) => {
  if (typeof policy.costThreshold !== 'number' || !policy.costCurrency) return offRow('cost', TRIGGER_LABELS.cost);
  const money = formatCurrencyAmount(String(policy.costThreshold), policy.costCurrency, digits);
  return onRow('cost', TRIGGER_LABELS.cost, `Approved value from ${money}`, `from ${money}`);
};

const consequenceRow: RowOf = (policy) => {
  const markers = [...policy.consequence.solTypes, ...policy.consequence.severities];
  if (markers.length === 0) return offRow('consequence', TRIGGER_LABELS.consequence);
  return onRow('consequence', TRIGGER_LABELS.consequence, `Always, on an event marked ${markers.join(' or ')}`);
};

const criticalRow: RowOf = (policy, { digits }) => {
  const { criticalities, thresholdFactor } = policy.criticalAssets;
  if (criticalities.length === 0) return offRow('critical', 'Critical assets');
  const factor = number(thresholdFactor, digits, 2);
  return onRow('critical', 'Critical assets', `Criticality ${criticalities.join(', ')}: the stop, quantity and bad-actor limits × ${factor}`);
};

const autoRow: RowOf = (policy) => onRow('auto', 'When a trigger fires', AUTO_LABELS[policy.autoCreate]);

/**
 * The Triggers card of a version (rulings 5, 6): one rule per row, named as its recommendation is named, "Off" for a
 * switched-off rule; the money row only for roles that see money.
 */
export function triggerRows(policy: RcaPolicyVersion, format: PolicyFormat, { money }: { money: boolean }): TriggerRow[] {
  const rows: RowOf[] = [durationRow, quantityRow, repeatRow, cumulativeRow, ...(money ? [costRow] : []), consequenceRow, criticalRow, autoRow];
  return rows.map((row) => row(policy, format));
}

/** The five triggers of a history line (the critical-asset and consequence rules and the firing have their own places). */
export const HISTORY_TRIGGER_KEYS: readonly TriggerKey[] = ['duration', 'quantity', 'repeat', 'cumulative', 'cost'];

/**
 * A version and when it applied (rulings 4, 16, Ask 3): "Version 2 · in force since 18 Oct 19:48", "Version 1 · built-in
 * default – 18 Oct 19:48". The version number is an identifier and stays as it is.
 */
export function versionHeadText(policy: Pick<RcaPolicyVersion, 'version' | 'effectiveFrom' | 'effectiveTo'>, at: (iso: string | null | undefined) => string): string {
  const name = `Version ${policy.version}`;
  const builtIn = isBuiltInDefaultStart(policy.effectiveFrom);
  if (!policy.effectiveTo) return builtIn ? `${name} · built-in default` : `${name} · in force since ${at(policy.effectiveFrom)}`;
  return `${name} · ${builtIn ? 'built-in default' : at(policy.effectiveFrom)} – ${at(policy.effectiveTo)}`;
}
