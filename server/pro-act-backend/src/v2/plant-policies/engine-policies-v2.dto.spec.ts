import {
  HDPE_OEE_CORE,
  HDPE_TOLERANCE,
} from '../../../test/fixtures/policies/hdpe-plant-rules';
import { rejectedFields } from '../../../test/support/dto-validation';
import {
  OEE_POLICY_DEFAULT,
  parseOeePolicy,
  parseReconciliationTolerance,
  RECONCILIATION_TOLERANCE_DEFAULT,
  ReconciliationTolerance,
} from '../../periods/engine-policy-bodies';
import {
  DAY_GATE_DEFAULT,
  DEFAULT_REVERSIBLE_KINDS,
  SUBMIT_GATE_DEFAULT,
} from '../../periods/reconciliation-options';
import {
  draftOeeCore,
  draftTolerance,
  editableTolerance,
  OeeCoreCreateDto,
  ToleranceCreateDto,
} from './engine-policies-v2.dto';

const BUDGET = '6c1e7f0a-3b2d-4e5f-8a9b-0c1d2e3f4a5b';
const LIMIT_BUDGET = '9d2f8e1b-4c3a-4f6e-9b0c-1d2e3f4a5b6c';

/** Extruder1's tolerance in force: absolute 2.4 t justified by a budget, with a budgeted bridge limit. */
const BASE: ReconciliationTolerance = {
  ...RECONCILIATION_TOLERANCE_DEFAULT,
  mode: 'absolute',
  value: 2.4,
  uncertaintyBudgetId: BUDGET,
  bridgeLimits: {
    absolute: 2.4,
    relative: null,
    overLimit: 'second_review',
    uncertaintyBudgetId: LIMIT_BUDGET,
  },
  reversibleKinds: ['availability', 'bridge'],
};

describe('engine plant-rule create DTOs (C01, decision 25)', () => {
  it('refuses a gate target above 1 and an unknown overlap rule, naming the field', async () => {
    expect(
      await rejectedFields(ToleranceCreateDto, {
        ...HDPE_TOLERANCE,
        submitGate: { mode: 'block', codedRatioTarget: 1.2 },
      }),
    ).toEqual(['submitGate.codedRatioTarget']);
    expect(
      await rejectedFields(OeeCoreCreateDto, {
        ...HDPE_OEE_CORE,
        overlapAllocation: 'largest',
      }),
    ).toEqual(['overlapAllocation']);
  });

  it('the coding-gate defaults stay warn 95 % / warn 99 % (decision 25)', () => {
    expect([SUBMIT_GATE_DEFAULT, DAY_GATE_DEFAULT]).toEqual([
      { mode: 'warn', codedRatioTarget: 0.95 },
      { mode: 'warn', codedRatioTarget: 0.99 },
    ]);
  });

  it('tolerance: every editable field is required; nullable limits and target accept null; epsilon > 0', async () => {
    expect(await rejectedFields(ToleranceCreateDto, HDPE_TOLERANCE)).toEqual(
      [],
    );
    expect(await rejectedFields(ToleranceCreateDto, {})).toEqual([
      'allowUnaccountedClassification',
      'bridgeLimits',
      'dayGate',
      'epsilon',
      'mode',
      'submitGate',
      'unaccountedTargetOfShortfall',
      'value',
    ]);
    expect(
      await rejectedFields(ToleranceCreateDto, {
        ...HDPE_TOLERANCE,
        epsilon: 0,
        unaccountedTargetOfShortfall: null,
        bridgeLimits: { absolute: -1, relative: 1.5, overLimit: 'ignore' },
      }),
    ).toEqual([
      'bridgeLimits.absolute',
      'bridgeLimits.overLimit',
      'bridgeLimits.relative',
      'epsilon',
    ]);
  });

  it('tolerance: reversible kinds and budgets are not writable here; a unit id must be a uuid', async () => {
    expect(
      await rejectedFields(ToleranceCreateDto, {
        ...HDPE_TOLERANCE,
        reversibleKinds: ['availability'],
        uncertaintyBudgetId: BUDGET,
        unitId: 'extruder1',
      }),
    ).toEqual(['reversibleKinds', 'uncertaintyBudgetId', 'unitId']);
    expect(
      await rejectedFields(ToleranceCreateDto, {
        ...HDPE_TOLERANCE,
        bridgeLimits: {
          ...HDPE_TOLERANCE.bridgeLimits,
          uncertaintyBudgetId: BUDGET,
        },
      }),
    ).toEqual(['bridgeLimits.uncertaintyBudgetId']);
  });

  it('OEE core: the three core fields only; micro-stops and stop events are refused here', async () => {
    expect(await rejectedFields(OeeCoreCreateDto, HDPE_OEE_CORE)).toEqual([]);
    expect(await rejectedFields(OeeCoreCreateDto, {})).toEqual([
      'derateComponent',
      'overlapAllocation',
      'plannedStopsInsideScheduleReduceAvailability',
    ]);
    expect(
      await rejectedFields(OeeCoreCreateDto, {
        ...HDPE_OEE_CORE,
        microStopSeconds: 120,
        tripReasonCodes: ['TRIP-EXT'],
      }),
    ).toEqual(['microStopSeconds', 'tripReasonCodes']);
  });
});

describe('drafted engine bodies keep what the route does not edit (F24)', () => {
  it('an absolute draft with a bridge limit keeps both budgets and the reversible kinds', () => {
    const drafted = draftTolerance(
      BASE,
      editableTolerance({
        ...HDPE_TOLERANCE,
        mode: 'absolute',
        value: 3,
        bridgeLimits: { absolute: 3, relative: null, overLimit: 'refuse' },
      }),
    );
    expect(parseReconciliationTolerance(drafted)).toMatchObject({
      mode: 'absolute',
      value: 3,
      uncertaintyBudgetId: BUDGET,
      bridgeLimits: {
        absolute: 3,
        overLimit: 'refuse',
        uncertaintyBudgetId: LIMIT_BUDGET,
      },
      reversibleKinds: ['availability', 'bridge'],
      submitGate: { mode: 'block', codedRatioTarget: 0.95 },
    });
  });

  it('a percent draft drops the tolerance budget; a cleared absolute limit drops the limit budget', () => {
    const drafted = parseReconciliationTolerance(
      draftTolerance(
        BASE,
        editableTolerance({
          ...HDPE_TOLERANCE,
          bridgeLimits: { absolute: null, relative: 0.01, overLimit: 'refuse' },
        }),
      ),
    );
    expect(drafted).not.toHaveProperty('uncertaintyBudgetId');
    expect(drafted.bridgeLimits).toEqual({
      absolute: null,
      relative: 0.01,
      overLimit: 'refuse',
    });
    expect(drafted).toMatchObject({ mode: 'percent', value: 0.005 });
  });

  it('a draft from the template states every option, the reversible kinds included', () => {
    const drafted = draftTolerance(
      RECONCILIATION_TOLERANCE_DEFAULT,
      editableTolerance(HDPE_TOLERANCE),
    );
    expect(drafted.reversibleKinds).toEqual([...DEFAULT_REVERSIBLE_KINDS]);
    expect(drafted.dayGate).toEqual({ mode: 'warn', codedRatioTarget: 0.99 });
  });

  it('an OEE core draft keeps the micro-stop classes, trip codes and stop events', () => {
    const base = {
      ...OEE_POLICY_DEFAULT,
      microStopSecondsByAssetClass: { bagger: 120 },
      tripReasonCodes: ['TRIP-EXT'],
      stopEvents: { incidentWindowSeconds: 300 },
    };
    expect(parseOeePolicy(draftOeeCore(base, HDPE_OEE_CORE))).toMatchObject({
      derateComponent: 'availability',
      overlapAllocation: 'first_out',
      microStopSeconds: 60,
      microStopSecondsByAssetClass: { bagger: 120 },
      tripReasonCodes: ['TRIP-EXT'],
      stopEvents: { incidentWindowSeconds: 300 },
    });
  });
});
