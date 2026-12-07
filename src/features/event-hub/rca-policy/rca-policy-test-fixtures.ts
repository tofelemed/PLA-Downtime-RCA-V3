import type { RcaPolicyVersion } from './rca-policy-api';

/**
 * Page 32 fixtures: HDPE-TRAIN's version 2 as captured (in force since 18 Oct 19:48 Tehran), the built-in default it
 * replaced (version 1, from the epoch), and the demo plant's copy with a money limit and two criticalities.
 */
export const HDPE_V2: RcaPolicyVersion = {
  id: 'pol-2',
  unitId: null,
  version: 2,
  state: 'approved',
  durationThresholdSeconds: 7200,
  costThreshold: null,
  costCurrency: null,
  lostQuantityShareOfDailyPlan: 0.01,
  repeatCount: 3,
  repeatWindowDays: 30,
  repeatMatch: 'asset_and_mode',
  criticalAssets: { criticalities: ['critical'], thresholdFactor: 0.5 },
  cumulative: { windowDays: 90, downtimeSeconds: 28800 },
  consequence: { solTypes: ['Safety'], severities: ['Critical'] },
  autoCreate: 'recommend',
  effectiveness: { baselineLookbackDays: 90, minExposureHours: 600, requiredReduction: 0.5, reviewDays: 90, zeroRepeatClasses: ['major'], minimumCoverage: 0.95 },
  fmea: {
    method: 'rpn',
    rpnThreshold: 100,
    severityReview: 9,
    priorityRules: [
      { priority: 'high', severityMin: 9, occurrenceMin: 4, detectionMin: 1 },
      { priority: 'high', severityMin: 7, occurrenceMin: 7, detectionMin: 1 },
      { priority: 'medium', severityMin: 5, occurrenceMin: 4, detectionMin: 4 },
    ],
  },
  fiveWhy: { guidelineLevels: 5, minLevels: 1, evidencePerLevel: true, unsupportedRootCauses: ['operator error', 'human error', 'operator mistake'] },
  investigation: {
    minor: { methodGroups: [['five_why', 'fishbone', 'logic_tree', 'fault_tree', 'change']], minTeamMembers: 0 },
    significant: { methodGroups: [['timeline'], ['fishbone', 'logic_tree'], ['five_why', 'fault_tree']], minTeamMembers: 2 },
    major: { methodGroups: [['timeline'], ['barrier', 'fault_tree', 'fmea'], ['five_why', 'fishbone', 'logic_tree']], minTeamMembers: 3 },
    critical: { methodGroups: [['timeline'], ['barrier', 'fault_tree', 'fmea'], ['five_why', 'fishbone', 'logic_tree']], minTeamMembers: 3 },
  },
  effectiveFrom: '2026-10-18T16:18:00.000Z',
  effectiveTo: null,
  approvedBy: 'u-reza',
  approvedAt: '2026-10-18T16:18:00.000Z',
  notes: null,
  createdAt: '2026-10-18T16:18:00.000Z',
  rowVersion: 1,
};

/** The built-in default (seeded at the epoch), closed when version 2 was saved. */
export const HDPE_V1: RcaPolicyVersion = {
  ...HDPE_V2,
  id: 'pol-1',
  version: 1,
  effectiveness: { ...HDPE_V2.effectiveness, minExposureHours: 720 },
  effectiveFrom: '1970-01-01T00:00:00.000Z',
  effectiveTo: '2026-10-18T16:18:00.000Z',
  approvedBy: null,
  approvedAt: null,
  notes: 'Seeded on first use from the SME D17 pilot',
  createdAt: '2026-10-17T09:00:00.000Z',
};

/** The demo plant: a money limit and two criticalities. */
export const DEMO_V2: RcaPolicyVersion = {
  ...HDPE_V2,
  id: 'demo-2',
  costThreshold: 3000,
  costCurrency: 'USD',
  criticalAssets: { criticalities: ['critical', 'high'], thresholdFactor: 0.5 },
};

/** The demo copy as a role without money receives it: the limit and its currency withheld (absent). */
export function withoutMoney(policy: RcaPolicyVersion): RcaPolicyVersion {
  const copy: Partial<RcaPolicyVersion> = { ...policy };
  delete copy.costThreshold;
  delete copy.costCurrency;
  return copy as RcaPolicyVersion;
}

/** Version 3, as a successful save returns it. */
export const HDPE_V3: RcaPolicyVersion = {
  ...HDPE_V2,
  id: 'pol-3',
  version: 3,
  effectiveFrom: '2026-11-13T07:35:00.000Z',
  approvedAt: '2026-11-13T07:35:00.000Z',
};

/** The plant format the text helpers receive: Latin digits, durations as the app writes them. */
export const FORMAT = {
  duration: (seconds: number) => (seconds % 3600 === 0 ? `${seconds / 3600} h` : `${Math.round(seconds / 60)} min`),
};
