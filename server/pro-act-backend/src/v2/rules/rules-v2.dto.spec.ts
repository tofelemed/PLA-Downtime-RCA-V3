import { rejectedFields } from '../../../test/support/dto-validation';
import { RuleV2CreateDto, RuleV2ValidateDto } from './rules-v2.dto';

const CODING_RULE_INPUT = {
  kind: 'coding_default',
  name: 'Long stops are unplanned',
  definition: {
    when: { all: [{ field: 'durationSeconds', op: 'gte', value: 3600 }] },
    then: [{ set: 'scheduleClass', value: 'unplanned' }],
  },
};

describe('rule kinds after P6 (C07, decision 22)', () => {
  it('a rule of kind validation or status_derivation is 400 naming kind', async () => {
    expect(
      await rejectedFields(RuleV2CreateDto, {
        ...CODING_RULE_INPUT,
        kind: 'validation',
      }),
    ).toEqual(['kind']);
    expect(
      await rejectedFields(RuleV2CreateDto, {
        ...CODING_RULE_INPUT,
        kind: 'status_derivation',
      }),
    ).toEqual(['kind']);
    expect(await rejectedFields(RuleV2CreateDto, CODING_RULE_INPUT)).toEqual(
      [],
    );
  });

  it('validate refuses the removed kinds and keeps rca_trigger_hint', async () => {
    const { definition } = CODING_RULE_INPUT;
    expect(
      await rejectedFields(RuleV2ValidateDto, {
        kind: 'validation',
        definition,
      }),
    ).toEqual(['kind']);
    expect(
      await rejectedFields(RuleV2ValidateDto, {
        kind: 'rca_trigger_hint',
        definition,
      }),
    ).toEqual([]);
  });
});
