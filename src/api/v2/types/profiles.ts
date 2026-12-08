/**
 * Production profiles, rates, valuation rates and rate imports (backend `src/v2/profiles/profile-v2.view.ts`,
 * plan 2.2). Decimals are strings; instants ISO 8601 UTC; validity half-open `[effectiveFrom, effectiveTo)`.
 */
export type VersionState = 'draft' | 'approved' | 'retired';

export const RATE_KINDS = ['nameplate', 'demonstrated', 'sustained', 'planning', 'budget', 'forecast'] as const;
export type RateKind = (typeof RATE_KINDS)[number];

export const RATE_TIMEBASES = ['s', 'min', 'h', 'd'] as const;
export type RateTimebase = (typeof RATE_TIMEBASES)[number];

export const CAPACITY_MODELS = ['single_stream', 'shared_capacity', 'independent_streams'] as const;
export type CapacityModel = (typeof CAPACITY_MODELS)[number];

export const VALUATION_BASES = [
  'contribution_margin',
  'standard_cost',
  'cost_per_hour',
  'variable_cost',
  'salvage_value',
  'disposal_cost',
  'downgrade_price_difference',
  'rework_cost',
  'rework_yield',
] as const;
export type ValuationBasis = (typeof VALUATION_BASES)[number];

export interface VersionFields {
  version: number;
  state: VersionState;
  effectiveFrom: string;
  effectiveTo: string | null;
  /** author of the draft (separation of duties); optional until every server view carries it */
  createdBy?: string | null;
  approvedBy: string | null;
  approvedAt: string | null;
  /** item 1.3: server-derived SuperAdmin self-decision (owner decision 2026-10-16); absent from older servers */
  selfDecided?: boolean;
  /** the server's mark on the approved version whose validity contains now (X-4, page 53 Ask 53.1) */
  inForce?: boolean;
  rowVersion: number;
  createdAt: string;
  updatedAt: string;
}

/** v1 values kept on a seeded draft profile for review only (MIG §18.2, D08). */
export interface LegacyProfileValues {
  capacity: string | null;
  capacityUom: string | null;
  idealCycleTime: string | null;
  standardRate: string | null;
  standardRateStatus: 'unconfirmed_legacy_cost';
}

export interface ProfileView extends VersionFields {
  id: string;
  unitId: string;
  productId: string;
  operatingMode: string;
  quantityUom: string | null;
  rateTimebase: RateTimebase | null;
  capacityModel: CapacityModel;
  actualsPolicyId: string | null;
  oeePolicyId: string | null;
  valuationPolicyId: string | null;
  productMixConstraints: Record<string, unknown> | null;
  legacy: LegacyProfileValues | null;
}

/** A rate copied onto a superseding profile version (7.3a, P07): `kind` = rate kind or valuation basis. */
export interface CarriedRateView {
  kind: string;
  rateId: string;
}

/** Answer of the profile approve: the version and the predecessor's rates carried over on a supersede. */
export interface ProfileApprovedView extends ProfileView {
  carriedRates: CarriedRateView[];
}

export interface RateView extends VersionFields {
  id: string;
  profileId: string;
  rateKind: RateKind;
  rate: string;
  timebase: RateTimebase;
  /** the server's conversion to quantity per second (8 dp) — never computed in the browser */
  ratePerSecond: string;
  source: 'manual' | 'import';
  externalId: string | null;
  rateImportId: string | null;
}

export interface ValuationRateView extends VersionFields {
  id: string;
  profileId: string | null;
  impactCodeId: string | null;
  basis: ValuationBasis;
  value: string;
  /** null for the ratio basis `rework_yield` (recovered per reworked quantity, SME V2) */
  currency: string | null;
  perUom: string;
}

/** One entry of a unit's grade-transition matrix (LA-08): a directional product change and its reference. */
export interface TransitionStandardView extends VersionFields {
  id: string;
  unitId: string;
  fromProductId: string;
  toProductId: string;
  /** SME E1: catalyst family / operating mode the entry applies to; null = any */
  catalystFamily: string | null;
  operatingMode: string | null;
  /** reference duration, seconds (decimal string) */
  referenceSeconds: string;
  referenceOffgradeQty: string | null;
  offgradeUom: string | null;
  sampleCount: number | null;
  evidence: string | null;
  notes: string | null;
}

export interface ImportRowError {
  line: number;
  code: string;
  message: string;
}

export interface RateImportView {
  id: string;
  kind: 'budget' | 'forecast' | 'mpc';
  externalId: string;
  revision: number;
  fileRef: string | null;
  state: string;
  counts: Record<string, number> | null;
  report: ImportRowError[];
  importedBy: string | null;
  createdAt: string;
  finishedAt: string | null;
  /** who approved or returned the import and when (owner D24, page 53 Ask 53.2); absent before the approval step */
  decidedBy?: string | null;
  decidedAt?: string | null;
  /** why a returned import was sent back */
  returnReason?: string | null;
}

/** `details.conflicts[]` of 409 VERSION_OVERLAP. */
export interface VersionConflict {
  id: string;
  version: number;
  effectiveFrom: string;
  effectiveTo: string | null;
}
