import { DEMAND_RULES, QUALITY_DISPOSITIONS, type DemandRule, type QualityDisposition } from '@/api/v2/types/valuation';

/**
 * The economic-view fields of a valuation policy (SME V2–V4, 14 Oct 2026): whether the economic view is on (a demand
 * rule) and how quality losses are disposed. No FX field: money is USD only (owner decision 9, 29 Nov 2026). The
 * browser only shapes the request; what the values mean is the server's.
 */
export interface EconomicFormValues {
  /** 'none' = no economic view */
  demandRule: DemandRule | 'none';
  /** impact code id → disposition */
  qualityDispositions: Record<string, QualityDisposition>;
  defaultQualityDisposition: QualityDisposition | 'none';
  manualLineHours: boolean;
}

/** The SME answers' pilot settings, used for a first version (finance confirms them). */
export const SME_ECONOMIC_DEFAULTS: EconomicFormValues = {
  demandRule: 'demand_constrained_only',
  qualityDispositions: {},
  defaultQualityDisposition: 'none',
  manualLineHours: true,
};

const oneOf = <T extends string>(value: unknown, allowed: readonly T[]): T | null =>
  typeof value === 'string' && (allowed as readonly string[]).includes(value) ? (value as T) : null;

function dispositionsOf(value: unknown): Record<string, QualityDisposition> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return {};
  const entries = Object.entries(value as Record<string, unknown>).flatMap(([id, d]) => {
    const disposition = oneOf(d, QUALITY_DISPOSITIONS);
    return disposition ? [[id, disposition] as const] : [];
  });
  return Object.fromEntries(entries);
}

/**
 * The economic-view fields of a stored body ("new version from this" copies it: no lost-sales rule = no economic
 * view); a fresh version (no body) starts from the pilot settings. Stored FX keys of versions 1–3 are not read.
 */
export function economicFormOf(body: Record<string, unknown> | null): EconomicFormValues {
  if (!body) return { ...SME_ECONOMIC_DEFAULTS };
  return {
    demandRule: oneOf(body.demandRule, DEMAND_RULES) ?? 'none',
    qualityDispositions: dispositionsOf(body.qualityDispositions),
    defaultQualityDisposition: oneOf(body.defaultQualityDisposition, QUALITY_DISPOSITIONS) ?? 'none',
    manualLineHours: body.manualLineHours === true,
  };
}

export function economicErrors(values: EconomicFormValues, defaultBasis: string): Record<string, string> {
  const errors: Record<string, string> = {};
  if (defaultBasis === 'economic_impact' && values.demandRule === 'none') {
    errors.defaultBasis = 'The economic view needs a lost-sales rule.';
  }
  return errors;
}

export interface EconomicBody {
  demandRule?: DemandRule;
  qualityDispositions?: Record<string, QualityDisposition>;
  defaultQualityDisposition?: QualityDisposition | null;
  manualLineHours?: boolean;
}

/** The economic-view request fields, only when a lost-sales rule is chosen. */
export function economicBody(values: EconomicFormValues): EconomicBody {
  if (values.demandRule === 'none') return {};
  return {
    demandRule: values.demandRule,
    qualityDispositions: { ...values.qualityDispositions },
    defaultQualityDisposition: values.defaultQualityDisposition === 'none' ? null : values.defaultQualityDisposition,
    manualLineHours: values.manualLineHours,
  };
}
