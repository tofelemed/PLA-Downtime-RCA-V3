import { EntityManager } from 'typeorm';
import { Rule } from '../../../rules/entities/rule.entity';
import { RuleVersion } from '../../../rules/entities/rule-version.entity';
import { ChangeRow, ChangeSource } from './change-types';
import { flattenJson, jsonSpecs, pathLabel } from './field-diff';

/** What one rule's change set reads: the rule and its versions (any order). */
export interface RuleChangeInput {
  rule: Pick<
    Rule,
    | 'id'
    | 'name'
    | 'description'
    | 'activeVersion'
    | 'draftDefinition'
    | 'retiredAt'
  >;
  versions: ReadonlyArray<Pick<RuleVersion, 'version' | 'definition'>>;
}

interface Sides {
  after: ChangeRow;
  before: ChangeRow | null;
  beforeLabel?: string;
}

const rowOf = (rule: RuleChangeInput['rule'], definition: unknown) => ({
  name: rule.name,
  description: rule.description,
  ...flattenJson(definition, 'definition'),
});

/**
 * The two sides of a rule's change. A draft (pending, or retired with the rule) reads against the version in force; a
 * decided activation has no draft left and reads the version it activated against the one in force before it (UI
 * review 42.5): versions are only appended by an activation or a rollback, each becoming the version in force.
 */
function sidesOf({ rule, versions }: RuleChangeInput): Sides {
  const versionOf = (number: number | null) =>
    number === null ? undefined : versions.find((v) => v.version === number);
  const active = versionOf(rule.activeVersion);
  if (rule.draftDefinition === null && rule.retiredAt === null && active) {
    const previous = versionOf(active.version - 1);
    return {
      after: rowOf(rule, active.definition),
      before: previous ? rowOf(rule, previous.definition) : null,
      beforeLabel: previous
        ? `Previous version ${previous.version}`
        : undefined,
    };
  }
  return {
    after: rowOf(rule, rule.draftDefinition),
    before: active ? rowOf(rule, active.definition) : null,
    beforeLabel: active ? `Active version ${active.version}` : undefined,
  };
}

/** One rule's change set source: every leaf of either definition, labelled by its path. */
export function ruleChangeSource(input: RuleChangeInput): ChangeSource {
  const { after, before, beforeLabel } = sidesOf(input);
  const specs = jsonSpecs(after, before).map((spec) => ({
    ...spec,
    label: spec.key.startsWith('definition.')
      ? pathLabel(spec.key.slice(11))
      : pathLabel(spec.key),
  }));
  return { id: input.rule.id, after, before, specs, beforeLabel };
}

/** Rules with the versions their change sets read: the active one and the one before it (two queries). */
export async function loadRuleChanges(
  manager: EntityManager,
  tenantId: string,
  ids: readonly string[],
): Promise<ChangeSource[]> {
  const rules = await manager
    .createQueryBuilder(Rule, 'r')
    .where('r.tenantId = :tenantId', { tenantId })
    .andWhere('r.id IN (:...ids)', { ids })
    .getMany();
  const active = rules.filter((rule) => rule.activeVersion !== null);
  const versions = active.length
    ? await manager
        .createQueryBuilder(RuleVersion, 'v')
        .where('v.tenantId = :tenantId', { tenantId })
        .andWhere('v.ruleId IN (:...ruleIds)', {
          ruleIds: active.map((rule) => rule.id),
        })
        .andWhere('v.version IN (:...versions)', {
          versions: active.flatMap((rule) => [
            rule.activeVersion,
            (rule.activeVersion ?? 0) - 1,
          ]),
        })
        .getMany()
    : [];
  return rules.map((rule) =>
    ruleChangeSource({
      rule,
      versions: versions.filter((version) => version.ruleId === rule.id),
    }),
  );
}
