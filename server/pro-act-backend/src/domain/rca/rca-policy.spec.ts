import * as fs from 'fs';
import * as path from 'path';
import {
  assertCostCurrency,
  isCriticalAsset,
  parseRcaPolicy,
  RCA_POLICY_DEFAULT,
  RcaPolicyError,
} from './rca-policy';
import { RCA_RULES_DEFAULT } from './rca-policy-rules';

const LEGACY = {
  durationThresholdSeconds: 3600,
  costThreshold: null,
  repeatCount: 3,
  repeatWindowDays: 30,
  autoCreate: 'recommend',
};

describe('parseRcaPolicy (D13 + SME D17 / CA2–CA8)', () => {
  it('the seed default file is the D17 pilot and parses to RCA_POLICY_DEFAULT', () => {
    const file = path.resolve(
      __dirname,
      '../../../../../contracts/policies/defaults/rca_policy.default.json',
    );
    const seed = JSON.parse(fs.readFileSync(file, 'utf8')) as { body: unknown };
    expect(parseRcaPolicy(seed.body)).toEqual(RCA_POLICY_DEFAULT);
    expect(RCA_POLICY_DEFAULT).toMatchObject({
      durationThresholdSeconds: 7200,
      lostQuantityShareOfDailyPlan: 0.01,
      repeatCount: 3,
      repeatWindowDays: 30,
      criticalAssets: { thresholdFactor: 0.5 },
      costThreshold: null,
    });
  });

  it('a D13 version keeps its behaviour: per-asset repeats, no quantity / cumulative / override', () => {
    expect(parseRcaPolicy(LEGACY)).toEqual({
      ...LEGACY,
      costCurrency: null,
      lostQuantityShareOfDailyPlan: null,
      repeatMatch: 'asset',
      criticalAssets: { criticalities: [], thresholdFactor: 1 },
      cumulative: null,
      consequence: { solTypes: [], severities: [] },
      ...RCA_RULES_DEFAULT,
    });
  });

  it('a money limit needs its currency (finance sets both); a D13 threshold without one stays inert', () => {
    const legacy = parseRcaPolicy({ ...LEGACY, costThreshold: 5000 });
    expect(legacy.costCurrency).toBeNull();
    expect(() => assertCostCurrency(legacy)).toThrow(RcaPolicyError);
    expect(
      parseRcaPolicy({ ...LEGACY, costThreshold: 5000, costCurrency: 'USD' })
        .costCurrency,
    ).toBe('USD');
  });

  it('a malformed section is an error, never a silent default', () => {
    expect(() => parseRcaPolicy({ ...LEGACY, repeatMatch: 'unit' })).toThrow(
      RcaPolicyError,
    );
    expect(() =>
      parseRcaPolicy({
        ...LEGACY,
        criticalAssets: { criticalities: ['A'], thresholdFactor: 2 },
      }),
    ).toThrow(RcaPolicyError);
    expect(() =>
      parseRcaPolicy({
        ...LEGACY,
        fmea: { ...RCA_RULES_DEFAULT.fmea, severityReview: 11 },
      }),
    ).toThrow(RcaPolicyError);
    expect(() =>
      parseRcaPolicy({
        ...LEGACY,
        investigation: {
          ...RCA_RULES_DEFAULT.investigation,
          minor: { methodGroups: [['x']], minTeamMembers: 0 },
        },
      }),
    ).toThrow(RcaPolicyError);
  });

  it('effectiveness.minimumCoverage: 0–1, a version without it behaves as 0.95 (owner, 18 Oct 2026)', () => {
    const { minimumCoverage, ...withoutField } =
      RCA_RULES_DEFAULT.effectiveness;
    expect(minimumCoverage).toBe(0.95);
    expect(
      parseRcaPolicy({ ...LEGACY, effectiveness: withoutField }).effectiveness
        .minimumCoverage,
    ).toBe(0.95);
    expect(
      parseRcaPolicy({
        ...LEGACY,
        effectiveness: { ...withoutField, minimumCoverage: 0.9 },
      }).effectiveness.minimumCoverage,
    ).toBe(0.9);
    for (const bad of [1.2, -0.1, '0.9', null]) {
      expect(() =>
        parseRcaPolicy({
          ...LEGACY,
          effectiveness: { ...withoutField, minimumCoverage: bad },
        }),
      ).toThrow('minimumCoverage must be a number in [0, 1]');
    }
  });

  it('criticalities compare case-insensitively', () => {
    const policy = parseRcaPolicy({
      ...LEGACY,
      criticalAssets: {
        criticalities: [' Critical ', 'A'],
        thresholdFactor: 0.5,
      },
    });
    expect(policy.criticalAssets.criticalities).toEqual(['critical', 'a']);
  });
});

describe('isCriticalAsset (10 Dec 2026: the asset form offers Critical)', () => {
  it('an asset marked Critical matches the seeded policy, which names critical', () => {
    expect(RCA_POLICY_DEFAULT.criticalAssets.criticalities).toEqual([
      'critical',
    ]);
    for (const value of ['Critical', 'critical', ' CRITICAL ']) {
      expect(isCriticalAsset(RCA_POLICY_DEFAULT, value)).toBe(true);
    }
    expect(isCriticalAsset(RCA_POLICY_DEFAULT, 'High')).toBe(false);
    expect(isCriticalAsset(RCA_POLICY_DEFAULT, null)).toBe(false);
  });

  it('a policy that names Critical in any case matches an asset in any case', () => {
    const policy = parseRcaPolicy({
      ...RCA_POLICY_DEFAULT,
      criticalAssets: {
        criticalities: ['Critical', 'HIGH'],
        thresholdFactor: 0.5,
      },
    });
    expect(isCriticalAsset(policy, 'critical')).toBe(true);
    expect(isCriticalAsset(policy, 'High')).toBe(true);
    expect(isCriticalAsset(policy, 'Medium')).toBe(false);
  });
});

describe('parseRcaPolicy: rootCauseEvidence (P03 D12)', () => {
  it('a version without the section blocks from significant; the class or null is kept', () => {
    expect(parseRcaPolicy(LEGACY).rootCauseEvidence).toEqual({
      blockFrom: 'significant',
    });
    expect(
      parseRcaPolicy({ ...LEGACY, rootCauseEvidence: { blockFrom: 'major' } })
        .rootCauseEvidence,
    ).toEqual({ blockFrom: 'major' });
    expect(
      parseRcaPolicy({ ...LEGACY, rootCauseEvidence: { blockFrom: null } })
        .rootCauseEvidence,
    ).toEqual({ blockFrom: null });
  });

  it('an unknown class is an error', () => {
    expect(() =>
      parseRcaPolicy({ ...LEGACY, rootCauseEvidence: { blockFrom: 'severe' } }),
    ).toThrow(RcaPolicyError);
  });
});
