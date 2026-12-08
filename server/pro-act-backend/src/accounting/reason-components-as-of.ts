import { LossEvent } from '../domain/accounting/accounting.types';
import {
  ReasonComponent,
  ReasonComponents,
} from '../domain/accounting/declared.types';
import {
  REASON_NOT_PLANT_CODE,
  reasonComponentKey,
} from '../domain/accounting/reason-component-key';
import { isWeighted } from '../domain/events/reason-weights';
import {
  MappingVersionRef,
  mappingVersionsInForce,
} from '../code-library/version-in-force';

export { reasonComponentKey };

const COMPONENTS: readonly string[] = [
  'availability',
  'performance',
  'quality',
];

/** What can name the loss component of one (event, reason) pair, as of the event start (D02). */
export interface ComponentSources {
  /** the reason is one of the period's plant's codes (tenant-strict) */
  plantCode: boolean;
  /** the event's own component, set by a user, on a single-reason event */
  override: string | null;
  /** the `reason_to_oee` rule version in force at the event start */
  rule: string | null;
  /** `defaults.oeeComponent` of the code version in force at the event start */
  versionDefault: string | null;
}

export interface ComponentOutcome {
  component: ReasonComponent | null;
  flag: typeof REASON_NOT_PLANT_CODE | null;
}

function asComponent(value: string | null): ReasonComponent | null {
  return value !== null && COMPONENTS.includes(value)
    ? (value as ReasonComponent)
    : null;
}

/**
 * A code that is not the plant's names no component and is flagged; otherwise the user's override, then the
 * rule, then the version default. Each counts only when it is availability, performance or quality.
 */
export function componentOf(sources: ComponentSources): ComponentOutcome {
  if (!sources.plantCode)
    return { component: null, flag: REASON_NOT_PLANT_CODE };
  if (sources.override !== null)
    return { component: asComponent(sources.override), flag: null };
  if (sources.rule !== null)
    return { component: asComponent(sources.rule), flag: null };
  return { component: asComponent(sources.versionDefault), flag: null };
}

/** One `code_versions` row of a reason code: its `defaults.oeeComponent` and validity. */
export interface CodeVersionRef {
  codeId: string;
  version: number;
  component: string | null;
  effectiveFrom: Date;
  effectiveTo: Date | null;
}

/** One `reason_to_oee` rule version. */
export interface OeeRuleRef extends MappingVersionRef {
  targetValue: string | null;
}

/** The bulk-read facts the components are resolved from. */
export interface ReasonFacts {
  /** the plant's own codes among those named: id → live `default_oee_component` */
  plantCodes: ReadonlyMap<string, string | null>;
  rules: readonly OeeRuleRef[];
  versions: readonly CodeVersionRef[];
  /** events whose `classificationBasis.oeeComponent` is user-set */
  userSetEvents: ReadonlySet<string>;
}

export interface ResolvedComponents {
  reasonComponents: ReasonComponents;
  /** `eventId:reasonCodeId` of every pair whose code is not the plant's, sorted */
  notPlantCodes: string[];
}

/** The reasons a declared share line is cut by: the weighted split's, else the single reason (as declared-lines). */
export function eventReasonIds(event: LossEvent): string[] {
  const weights = event.reasonWeights;
  if (isWeighted(weights))
    return [...new Set(weights.map((w) => w.reasonCodeId))];
  return event.reasonCodeId ? [event.reasonCodeId] : [];
}

function groupBy<T>(
  rows: readonly T[],
  key: (row: T) => string,
): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const row of rows)
    groups.set(key(row), [...(groups.get(key(row)) ?? []), row]);
  return groups;
}

/**
 * The code's default at `at`: the latest version started by then; an instant before the first version takes the
 * first (the baseline is the code as created); a code without history has never changed, so its live default.
 */
function versionDefaultAt(
  versions: readonly CodeVersionRef[] | undefined,
  live: string | null,
  at: Date,
): string | null {
  if (!versions || versions.length === 0) return live;
  const byVersion = [...versions].sort((a, b) => a.version - b.version);
  const started = byVersion.filter(
    (v) => v.effectiveFrom.getTime() <= at.getTime(),
  );
  return (started.at(-1) ?? byVersion[0]).component;
}

function ruleAt(
  rules: readonly OeeRuleRef[] | undefined,
  at: Date,
): string | null {
  if (!rules || rules.length === 0) return null;
  const inForce = mappingVersionsInForce(rules, at);
  return rules.find((r) => inForce.has(r.id))?.targetValue ?? null;
}

/** Every (event, reason) pair's component as of the event start, keyed `eventId:reasonCodeId`, sorted by key. */
export function resolveComponents(
  events: readonly LossEvent[],
  facts: ReasonFacts,
): ResolvedComponents {
  const rules = groupBy(facts.rules, (r) => r.sourceCodeId);
  const versions = groupBy(facts.versions, (v) => v.codeId);
  const entries: Array<[string, ReasonComponent | null]> = [];
  const notPlantCodes: string[] = [];
  for (const event of events) {
    const reasons = eventReasonIds(event);
    const userSet =
      reasons.length === 1 && facts.userSetEvents.has(event.eventId);
    for (const reasonId of reasons) {
      const key = reasonComponentKey(event.eventId, reasonId);
      const outcome = componentOf({
        plantCode: facts.plantCodes.has(reasonId),
        override: userSet ? event.oeeComponent : null,
        rule: ruleAt(rules.get(reasonId), event.start),
        versionDefault: versionDefaultAt(
          versions.get(reasonId),
          facts.plantCodes.get(reasonId) ?? null,
          event.start,
        ),
      });
      entries.push([key, outcome.component]);
      if (outcome.flag) notPlantCodes.push(key);
    }
  }
  entries.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return {
    reasonComponents: Object.fromEntries(entries),
    notPlantCodes: [...new Set(notPlantCodes)].sort(),
  };
}
