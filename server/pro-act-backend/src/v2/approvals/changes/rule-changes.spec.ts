import { RuleDefinition } from '../../../rules/grammar/rule-definition';
import { changeSetOf } from './field-diff';
import { RuleChangeInput, ruleChangeSource } from './rule-changes';

const condition = (value: number): RuleDefinition => ({
  when: { all: [{ field: 'durationSeconds', op: 'gte', value }] },
  then: [{ set: 'scheduleClass', value: 'unplanned' }],
});
const rule = (extra: Partial<RuleChangeInput['rule']> = {}) => ({
  id: '00000000-0000-4000-8000-000000000003',
  name: 'Long stops are unplanned',
  description: 'Stops over two hours',
  activeVersion: 2,
  draftDefinition: null,
  retiredAt: null,
  ...extra,
});
const versions = [
  { version: 1, definition: condition(3600) },
  { version: 2, definition: condition(7200) },
];
const valueOf = (input: RuleChangeInput) =>
  changeSetOf(ruleChangeSource(input)).fields.find(
    (field) => field.key === 'definition.when.all.0.value',
  );

/**
 * UI review 42.5 (fix round 8): a decided rule activation read its active version against nothing (the draft is gone
 * once activated), so every condition read as removed. A decided activation reads the version it activated against the
 * version in force before it.
 */
describe('rule changes (UI review 42.5)', () => {
  it('a pending draft reads against the active version', () => {
    const source = ruleChangeSource({
      rule: rule({ draftDefinition: condition(10800) }),
      versions,
    });
    expect(source.beforeLabel).toBe('Active version 2');
    expect(changeSetOf(source).mode).toBe('diff');
  });

  it('a decided activation reads the activated version against the version in force before it', () => {
    const input = { rule: rule(), versions };
    const source = ruleChangeSource(input);
    expect(source.beforeLabel).toBe('Previous version 1');
    expect(changeSetOf(source).mode).toBe('diff');
    const field = valueOf(input);
    expect(field?.changed).toBe(true);
    expect(field?.before).toBe('3600');
    expect(field?.after).toBe('7200');
  });

  it('a first activation has no version before it', () => {
    const source = ruleChangeSource({
      rule: rule({ activeVersion: 1 }),
      versions: versions.slice(0, 1),
    });
    expect(source.before).toBeNull();
    expect(changeSetOf(source).mode).toBe('full');
  });

  it('a retired rule keeps the draft it retired against the version then in force', () => {
    const source = ruleChangeSource({
      rule: rule({
        retiredAt: new Date('2026-11-14T08:00:00Z'),
        draftDefinition: condition(10800),
      }),
      versions,
    });
    expect(source.beforeLabel).toBe('Active version 2');
    expect(JSON.stringify(source.after)).toContain('10800');
  });
});
