import {
  isReportingCurrency,
  REPORTING_CURRENCIES,
  ReportingCurrency,
} from './reporting-currency';
import {
  DEMAND_RULES,
  DefaultBasis,
  EconomicRules,
  QUALITY_DISPOSITIONS,
  QualityDisposition,
  ValuationPolicySnapshot,
} from './valuation.types';

export class ValuationPolicyError extends Error {}

/**
 * `valuation_basis` body from version 4 (contracts/policies/valuation_basis.schema.json `bodyV4`; owner decision 9,
 * 29 Nov 2026: USD only). Stored versions 1–3 may also carry the `LEGACY_BODY_KEYS`; the parser reads them as USD only.
 * A type (not an interface) so that a body is a `Record<string, unknown>` for `assertUsdOnlyBody`.
 */
export type ValuationPolicyBody = {
  defaultBasis: DefaultBasis;
  timeBasisRule: 'exclusive' | 'independent_components';
  /** always `["USD"]`; a list because stored history and the responses keep the per-currency shape (D-P2-1) */
  reportingCurrencies: ReportingCurrency[];
  independentImpactCodeIds?: string[];
  /** SME V2–V4 (from version 3): the economic view */
  demandRule?: EconomicRules['demandRule'];
  qualityDispositions?: Record<string, QualityDisposition>;
  defaultQualityDisposition?: QualityDisposition | null;
  manualLineHours?: boolean;
};

/**
 * `valuation_basis.v4.default.json`: the SME answers of 14 Oct 2026 without FX — the economic view is the default
 * management value (V8), lost output is lost contribution only when demand was constrained (V3), manual downtime lines
 * get hours only from their evidenced events (V4); no quality disposition default (finance maps impact codes). Seeded
 * unapproved; a finance approver (never the author) approves it (V1).
 */
export const VALUATION_POLICY_V4_BODY: ValuationPolicyBody = {
  defaultBasis: 'economic_impact',
  timeBasisRule: 'exclusive',
  reportingCurrencies: ['USD'],
  independentImpactCodeIds: [],
  demandRule: 'demand_constrained_only',
  qualityDispositions: {},
  defaultQualityDisposition: null,
  manualLineHours: true,
};

/** Keys of stored versions 1–3 (the v1 currency and the FX rule); a new version never carries them. */
export const LEGACY_BODY_KEYS = [
  'currency',
  'fxPolicy',
  'fxRateType',
  'fxDateRule',
  'fxAverageMaxDeviation',
] as const;

/** A new version's body: reporting currencies exactly `["USD"]` and none of the legacy keys (422 `INVALID_POLICY`). */
export function assertUsdOnlyBody(
  body: Readonly<Record<string, unknown>>,
): void {
  const list = body.reportingCurrencies;
  if (
    !Array.isArray(list) ||
    list.length !== 1 ||
    !isReportingCurrency(list[0])
  )
    throw new ValuationPolicyError(
      `reportingCurrencies must be ${JSON.stringify(REPORTING_CURRENCIES)}`,
    );
  const legacy = LEGACY_BODY_KEYS.find((key) => body[key] !== undefined);
  if (legacy)
    throw new ValuationPolicyError(
      `${legacy} is no longer accepted (USD only)`,
    );
}

const CURRENCY = /^[A-Z]{3}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function oneOf<T extends string>(
  value: unknown,
  allowed: readonly T[],
  field: string,
): T {
  if (!(allowed as readonly unknown[]).includes(value)) {
    throw new ValuationPolicyError(
      `${field} must be one of ${allowed.join(', ')}`,
    );
  }
  return value as T;
}

function strings(value: unknown, pattern: RegExp, field: string): string[] {
  if (value === undefined) return [];
  if (
    !Array.isArray(value) ||
    !value.every((v) => typeof v === 'string' && pattern.test(v))
  ) {
    throw new ValuationPolicyError(`${field} must be a list of valid codes`);
  }
  return [...new Set(value as string[])];
}

/** Currencies a stored body names: the v2+ list, else the v1 currency unless it is the `XXX` placeholder. */
function storedCurrenciesOf(value: Record<string, unknown>): string[] {
  if (value.reportingCurrencies !== undefined) {
    const list = strings(
      value.reportingCurrencies,
      CURRENCY,
      'reportingCurrencies',
    );
    if (list.length === 0)
      throw new ValuationPolicyError('reportingCurrencies must not be empty');
    return list;
  }
  if (typeof value.currency !== 'string' || !CURRENCY.test(value.currency)) {
    throw new ValuationPolicyError(
      'currency or reportingCurrencies is required',
    );
  }
  return value.currency === 'XXX' ? [] : [value.currency];
}

function dispositionsOf(value: unknown): Record<string, QualityDisposition> {
  if (value === undefined) return {};
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    throw new ValuationPolicyError(
      'qualityDispositions must map impact code ids to dispositions',
    );
  const entries = Object.entries(value as Record<string, unknown>);
  return Object.fromEntries(
    entries.map(([id, disposition]) => {
      if (!UUID.test(id))
        throw new ValuationPolicyError(
          'qualityDispositions keys must be impact code ids',
        );
      return [
        id,
        oneOf(disposition, QUALITY_DISPOSITIONS, 'qualityDispositions'),
      ];
    }),
  );
}

/** v3 economic rules, only when the body names a demand rule. */
function economicOf(value: Record<string, unknown>): EconomicRules | undefined {
  if (value.demandRule === undefined) return undefined;
  const fallback = value.defaultQualityDisposition ?? null;
  if (
    value.manualLineHours !== undefined &&
    typeof value.manualLineHours !== 'boolean'
  )
    throw new ValuationPolicyError('manualLineHours must be a boolean');
  return {
    demandRule: oneOf(value.demandRule, DEMAND_RULES, 'demandRule'),
    qualityDispositions: dispositionsOf(value.qualityDispositions),
    defaultQualityDisposition:
      fallback === null
        ? null
        : oneOf(fallback, QUALITY_DISPOSITIONS, 'defaultQualityDisposition'),
    manualLineHours: value.manualLineHours === true,
  };
}

/**
 * Parses a stored body into what valuation applies; refuses a malformed body instead of guessing. USD only (owner
 * decision 9): a stored IRR entry is dropped, the FX keys of versions 1–3 are ignored and nothing is converted.
 */
export function parseValuationPolicy(
  body: unknown,
  ref: { id: string | null; version: number | null; approved: boolean },
): ValuationPolicySnapshot {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new ValuationPolicyError('policy body must be an object');
  }
  const value = body as Record<string, unknown>;
  const currencies = storedCurrenciesOf(value).filter(isReportingCurrency);
  const economic = economicOf(value);
  return {
    ...ref,
    // VAL01: a version without USD (the `XXX` placeholder, an IRR-only body) is never in production use, approved or not
    approved: ref.approved && currencies.length > 0,
    defaultBasis: defaultBasisOf(value.defaultBasis, economic),
    timeBasisRule: oneOf(
      value.timeBasisRule,
      ['exclusive', 'independent_components'],
      'timeBasisRule',
    ),
    currencies,
    fxPolicy: 'none',
    independentImpactCodeIds: strings(
      value.independentImpactCodeIds,
      UUID,
      'independentImpactCodeIds',
    ),
    ...(economic ? { economic } : {}),
  };
}

/** The economic view can only be the default when the body defines it (V8). */
function defaultBasisOf(
  value: unknown,
  economic: EconomicRules | undefined,
): DefaultBasis {
  const allowed: DefaultBasis[] = economic
    ? ['contribution_margin', 'standard_cost', 'economic_impact']
    : ['contribution_margin', 'standard_cost'];
  return oneOf(value, allowed, 'defaultBasis');
}
