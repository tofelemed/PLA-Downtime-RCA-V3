import {
  ACTUALS_SOURCES,
  ActualsSource,
  CoverageGatePolicy,
  SourceAuthorityPolicy,
} from '../domain/actuals/period/period-actuals.types';
import {
  parseConditions,
  parseMeasurementHierarchy,
} from './measurement-hierarchy-body';
import { PolicyBodyError } from './policy-body-error';

export { PolicyBodyError };

/**
 * D05 defaults recorded 2026-10-07, source authority revised by 3.9 (I06: one MQTT source per unit, no
 * fallback; manual is an explicit override) — the bodies of `contracts/policies/defaults/coverage_gate.default.json`
 * and `source_authority.default.json` (kept equal by `policy-bodies.spec.ts`). Used to seed a tenant's
 * first policy version, never as a silent fallback for a stored policy.
 */
export const COVERAGE_GATE_DEFAULT: CoverageGatePolicy = {
  requiredCoverageRatio: 1,
  allowProportionalEstimate: true,
  countApprovedSubstitutionsAsAccepted: true,
};

export const SOURCE_AUTHORITY_DEFAULT: SourceAuthorityPolicy = {
  measurement: 'output',
  productId: null,
  primarySource: 'mqtt',
  fallback: null,
  conflictTolerance: 0,
  overrideRole: 'integration_admin',
  lateDataWindowDays: 45,
};

/** I12 (5.13b): the window a stored version without `lateDataWindowDays` reads. */
export const LATE_DATA_WINDOW_DEFAULT_DAYS = 45;
const LATE_DATA_WINDOW_MAX_DAYS = 400;

function record(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new PolicyBodyError('policy body must be an object');
  }
  return value as Record<string, unknown>;
}

function ratio(value: unknown, field: string): number {
  if (typeof value !== 'number' || !(value >= 0 && value <= 1)) {
    throw new PolicyBodyError(`${field} must be a number in [0, 1]`);
  }
  return value;
}

function flag(value: unknown, field: string): boolean {
  if (typeof value !== 'boolean')
    throw new PolicyBodyError(`${field} must be a boolean`);
  return value;
}

function windowDays(value: unknown): number {
  if (value === undefined || value === null)
    return LATE_DATA_WINDOW_DEFAULT_DAYS;
  if (
    typeof value !== 'number' ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > LATE_DATA_WINDOW_MAX_DAYS
  ) {
    throw new PolicyBodyError(
      `lateDataWindowDays must be a whole number from 1 to ${LATE_DATA_WINDOW_MAX_DAYS}`,
    );
  }
  return value;
}

function source(value: unknown, field: string): ActualsSource {
  if (!(ACTUALS_SOURCES as readonly unknown[]).includes(value)) {
    throw new PolicyBodyError(
      `${field} must be one of ${ACTUALS_SOURCES.join(', ')}`,
    );
  }
  return value as ActualsSource;
}

export function parseCoverageGate(body: unknown): CoverageGatePolicy {
  const value = record(body);
  return {
    requiredCoverageRatio: ratio(
      value.requiredCoverageRatio,
      'requiredCoverageRatio',
    ),
    allowProportionalEstimate: flag(
      value.allowProportionalEstimate,
      'allowProportionalEstimate',
    ),
    countApprovedSubstitutionsAsAccepted: flag(
      value.countApprovedSubstitutionsAsAccepted,
      'countApprovedSubstitutionsAsAccepted',
    ),
  };
}

export function parseSourceAuthority(body: unknown): SourceAuthorityPolicy {
  const value = record(body);
  if (value.measurement !== 'output') {
    throw new PolicyBodyError(
      'actuals need a source_authority policy for measurement "output"',
    );
  }
  const fallback =
    value.fallback === null || value.fallback === undefined
      ? null
      : record(value.fallback);
  const conditions = parseConditions(
    fallback ? fallback.conditions : [],
    'fallback.conditions',
  );
  const primarySource = source(value.primarySource, 'primarySource');
  const measurementHierarchy = parseMeasurementHierarchy(
    value.measurementHierarchy,
    primarySource,
  );
  return {
    measurement: 'output',
    productId: typeof value.productId === 'string' ? value.productId : null,
    primarySource,
    fallback: fallback
      ? {
          conditions,
          source: source(fallback.source, 'fallback.source'),
        }
      : null,
    conflictTolerance: ratio(value.conflictTolerance, 'conflictTolerance'),
    overrideRole:
      typeof value.overrideRole === 'string'
        ? value.overrideRole
        : 'integration_admin',
    lateDataWindowDays: windowDays(value.lateDataWindowDays),
    ...(measurementHierarchy ? { measurementHierarchy } : {}),
  };
}
