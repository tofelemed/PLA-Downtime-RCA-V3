import { readFileSync } from 'fs';
import { resolve } from 'path';
import { ValidationFailedException } from '../common/errors/validation-failed.exception';
import { createValidationPipe } from '../common/validation/validation-pipe.factory';
import { SourceAuthorityVersionDto } from '../v2/source-authority/source-authority-v2.dto';
import {
  COVERAGE_GATE_DEFAULT,
  parseCoverageGate,
  parseSourceAuthority,
  PolicyBodyError,
  SOURCE_AUTHORITY_DEFAULT,
} from './policy-bodies';
import {
  OEE_POLICY_DEFAULT,
  parseOeePolicy,
  parseReconciliationTolerance,
  RECONCILIATION_TOLERANCE_DEFAULT,
} from './engine-policy-bodies';

const DEFAULTS_DIR = resolve(
  __dirname,
  '../../../../contracts/policies/defaults',
);

function defaultBody(kind: string): unknown {
  const doc = JSON.parse(
    readFileSync(resolve(DEFAULTS_DIR, `${kind}.default.json`), 'utf8'),
  ) as { body: unknown };
  return doc.body;
}

describe('accounting policy bodies (plan 2.4, D05)', () => {
  it('the seeded defaults equal the contracts defaults', () => {
    expect(COVERAGE_GATE_DEFAULT).toEqual(defaultBody('coverage_gate'));
    expect(SOURCE_AUTHORITY_DEFAULT).toEqual(defaultBody('source_authority'));
  });

  it('parses the defaults unchanged', () => {
    expect(parseCoverageGate(defaultBody('coverage_gate'))).toEqual(
      COVERAGE_GATE_DEFAULT,
    );
    expect(parseSourceAuthority(defaultBody('source_authority'))).toEqual(
      SOURCE_AUTHORITY_DEFAULT,
    );
  });

  it('refuses malformed bodies instead of guessing', () => {
    expect(() =>
      parseCoverageGate({ ...COVERAGE_GATE_DEFAULT, requiredCoverageRatio: 2 }),
    ).toThrow(PolicyBodyError);
    expect(() =>
      parseSourceAuthority({
        ...SOURCE_AUTHORITY_DEFAULT,
        primarySource: 'guess',
      }),
    ).toThrow(PolicyBodyError);
    expect(() =>
      parseSourceAuthority({
        ...SOURCE_AUTHORITY_DEFAULT,
        measurement: 'state',
      }),
    ).toThrow(PolicyBodyError);
  });
});

describe('source authority simplified (3.9, I06 / I07)', () => {
  const stored = {
    measurement: 'output',
    productId: null,
    primarySource: 'pi_output_ef',
    fallback: {
      conditions: ['primary_stale', 'primary_bad_quality', 'primary_missing'],
      source: 'pi_counter',
    },
    conflictTolerance: 0,
    overrideRole: 'integration_admin',
  };
  const validBody = {
    measurementHierarchy: {
      boundary: 'reactor_outlet',
      conditions: ['primary_missing'],
      entries: [
        {
          rank: 1,
          sourceClass: 'calibrated_primary',
          source: 'mqtt',
          boundary: 'reactor_outlet',
        },
      ],
    },
  };

  // inline, as production-event-list-query.dto.spec.ts: P1's shared rejectedFields is not on this branch
  async function rejectedFields(body: object): Promise<string[]> {
    try {
      await createValidationPipe().transform(body, {
        type: 'body',
        metatype: SourceAuthorityVersionDto,
      });
    } catch (error) {
      expect(error).toBeInstanceOf(ValidationFailedException);
      return (error as ValidationFailedException).fieldErrors.map(
        (fieldError) => fieldError.field,
      );
    }
    throw new Error('expected validation to fail');
  }

  it('the default is one MQTT source and no fallback', () => {
    expect(SOURCE_AUTHORITY_DEFAULT).toMatchObject({
      primarySource: 'mqtt',
      fallback: null,
    });
  });

  it('a stored version listing primary_stale reads as primary_missing; a new one is refused (I07)', async () => {
    expect(
      parseSourceAuthority({
        ...stored,
        fallback: { conditions: ['primary_stale'], source: 'pi_counter' },
      }).fallback?.conditions,
    ).toEqual(['primary_missing']);
    expect(parseSourceAuthority(stored).fallback?.conditions).toEqual([
      'primary_missing',
      'primary_bad_quality',
    ]);
    expect(
      await rejectedFields({
        ...validBody,
        fallback: { conditions: ['primary_stale'], source: 'manual' },
      }),
    ).toEqual(['fallback']);
    const staleHierarchy = {
      measurementHierarchy: {
        ...validBody.measurementHierarchy,
        conditions: ['primary_stale'],
      },
    };
    expect((await rejectedFields(staleHierarchy)).join(' ')).toMatch(
      /conditions/,
    );
    await expect(
      createValidationPipe().transform(validBody, {
        type: 'body',
        metatype: SourceAuthorityVersionDto,
      }),
    ).resolves.toBeInstanceOf(SourceAuthorityVersionDto);
  });

  it('a stored hierarchy listing primary_stale reads as primary_missing, de-duplicated', () => {
    const parsed = parseSourceAuthority({
      ...stored,
      primarySource: 'mqtt',
      fallback: null,
      measurementHierarchy: {
        ...validBody.measurementHierarchy,
        conditions: ['primary_stale', 'primary_missing', 'primary_bad_quality'],
      },
    });
    expect(parsed.measurementHierarchy?.conditions).toEqual([
      'primary_missing',
      'primary_bad_quality',
    ]);
    expect(() =>
      parseSourceAuthority({
        ...stored,
        fallback: { conditions: ['primary_late'], source: 'pi_counter' },
      }),
    ).toThrow(PolicyBodyError);
  });
});

describe('engine policy bodies (plan 2.5, D04 / D06)', () => {
  it('the seeded defaults equal the contracts defaults and parse unchanged', () => {
    expect(OEE_POLICY_DEFAULT).toEqual(defaultBody('oee_policy'));
    expect(RECONCILIATION_TOLERANCE_DEFAULT).toEqual(
      defaultBody('reconciliation_tolerance'),
    );
    expect(parseOeePolicy(defaultBody('oee_policy'))).toEqual(
      OEE_POLICY_DEFAULT,
    );
    expect(
      parseReconciliationTolerance(defaultBody('reconciliation_tolerance')),
    ).toEqual(RECONCILIATION_TOLERANCE_DEFAULT);
  });

  it('SME D7 (14 Oct 2026): new plants allocate overlapping stops first-out; a version written before the option keeps equal shares', () => {
    expect(OEE_POLICY_DEFAULT.overlapAllocation).toBe('first_out');
    const { overlapAllocation: _omitted, ...beforeTheOption } =
      OEE_POLICY_DEFAULT;
    expect(parseOeePolicy(beforeTheOption).overlapAllocation).toBe(
      'equal_share',
    );
  });

  it('decision 20 (29 Nov 2026): new plants book transition time as a plan loss; a version written before the option keeps it a plan loss too', () => {
    expect(OEE_POLICY_DEFAULT.transitionAllowanceInPlan).toBe('loss');
    const beforeTheOption: Record<string, unknown> = { ...OEE_POLICY_DEFAULT };
    delete beforeTheOption.transitionAllowanceInPlan;
    expect(parseOeePolicy(beforeTheOption).transitionAllowanceInPlan).toBe(
      'loss',
    );
    expect(() =>
      parseOeePolicy({
        ...OEE_POLICY_DEFAULT,
        transitionAllowanceInPlan: 'excluded',
      }),
    ).toThrow(PolicyBodyError);
  });

  it('SME R7 (14 Oct 2026): new plants aim for Unaccounted below 2 % of the shortfall; an older version has no target', () => {
    expect(RECONCILIATION_TOLERANCE_DEFAULT.unaccountedTargetOfShortfall).toBe(
      0.02,
    );
    const { unaccountedTargetOfShortfall: _omitted, ...beforeTheTarget } =
      RECONCILIATION_TOLERANCE_DEFAULT;
    expect(
      parseReconciliationTolerance(beforeTheTarget)
        .unaccountedTargetOfShortfall,
    ).toBeNull();
    expect(() =>
      parseReconciliationTolerance({
        ...RECONCILIATION_TOLERANCE_DEFAULT,
        unaccountedTargetOfShortfall: 2,
      }),
    ).toThrow(PolicyBodyError);
  });

  it('refuses malformed bodies', () => {
    expect(() =>
      parseOeePolicy({ ...OEE_POLICY_DEFAULT, derateComponent: 'quality' }),
    ).toThrow(PolicyBodyError);
    expect(() =>
      parseReconciliationTolerance({
        ...RECONCILIATION_TOLERANCE_DEFAULT,
        epsilon: -1,
      }),
    ).toThrow(PolicyBodyError);
  });
});

/** P6 Task 6.4d (C07, review focus 3): nothing read `cadenceSeconds`; stored bodies keep it and still parse. */
describe('source authority without cadenceSeconds (6.4d)', () => {
  it('a stored source-authority body with cadenceSeconds parses and the field is gone', () => {
    const parsed = parseSourceAuthority({
      ...SOURCE_AUTHORITY_DEFAULT,
      cadenceSeconds: 60,
    });
    expect(parsed).not.toHaveProperty('cadenceSeconds');
    expect(parsed.primarySource).toBe('mqtt');
  });
});

/** P5 Task 5.13b (I12): how many days after a period's end late data still recomputes it. */
describe('source authority late data window (5.13b)', () => {
  it('a stored source_authority body without lateDataWindowDays reads 45; 0 and 401 are refused', () => {
    const stored: Record<string, unknown> = { ...SOURCE_AUTHORITY_DEFAULT };
    delete stored.lateDataWindowDays;
    expect(parseSourceAuthority(stored).lateDataWindowDays).toBe(45);
    expect(
      parseSourceAuthority({ ...stored, lateDataWindowDays: 7 })
        .lateDataWindowDays,
    ).toBe(7);
    for (const days of [0, 401, 1.5, '7']) {
      expect(() =>
        parseSourceAuthority({ ...stored, lateDataWindowDays: days }),
      ).toThrow(PolicyBodyError);
    }
  });

  it('a version body takes an optional whole number of days, 1 to 400', async () => {
    const pipe = createValidationPipe();
    const body = (lateDataWindowDays: unknown) => ({
      measurementHierarchy: null,
      lateDataWindowDays,
    });
    await expect(
      pipe.transform(body(7), {
        type: 'body',
        metatype: SourceAuthorityVersionDto,
      }),
    ).resolves.toMatchObject({ lateDataWindowDays: 7 });
    for (const days of [0, 401, 2.5]) {
      await expect(
        pipe.transform(body(days), {
          type: 'body',
          metatype: SourceAuthorityVersionDto,
        }),
      ).rejects.toBeInstanceOf(ValidationFailedException);
    }
  });
});
