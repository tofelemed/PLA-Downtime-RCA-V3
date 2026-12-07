import { rejectedFields } from '../../../test/support/dto-validation';
import { CodeMappingRuleV2CreateDto } from './code-mapping-rule-v2.dto';
import { CodeV2CreateDto } from './code-v2.dto';

const REASON = '2f1b4a6e-1111-4c3d-8e9f-000000000001';

/** P6 Task 6.5 (decision 23): a cost code carries no cost; cost per hour is a valuation rate. */
describe('cost code DTOs', () => {
  it('a cost-code body with costPerHour is 400 naming it', async () => {
    expect(
      await rejectedFields(CodeV2CreateDto, {
        code: 'MECH',
        name: 'Mechanical',
        costPerHour: '4200',
      }),
    ).toEqual(['costPerHour']);
  });

  it('the same body without costPerHour is valid', async () => {
    expect(
      await rejectedFields(CodeV2CreateDto, {
        code: 'MECH',
        name: 'Mechanical',
      }),
    ).toEqual([]);
  });

  it('a mapping rule of kind impact_to_valuation is 400 naming ruleKind', async () => {
    expect(
      await rejectedFields(CodeMappingRuleV2CreateDto, {
        ruleKind: 'impact_to_valuation',
        sourceCodeId: REASON,
        targetValue: '4200',
      }),
    ).toEqual(['ruleKind']);
  });
});
