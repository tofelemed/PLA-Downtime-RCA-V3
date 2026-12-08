import { ApiProperty } from '@nestjs/swagger';
import { formatDec, toDec } from '../../domain/actuals/decimal';
import { versionSelfApproved } from '../../domain/approvals/self-decision';
import { ImportRowError } from '../../domain/profiles/rate-import-rows';
import { versionInForce } from '../../domain/profiles/version-in-force';
import { formatRate, ratePerSecond } from '../../domain/profiles/rate-math';
import {
  LegacyProfileValues,
  ProductionProfile,
} from '../../profiles/entities/production-profile.entity';
import {
  RateImport,
  RateImportCounts,
} from '../../profiles/entities/rate-import.entity';
import { UnitProductRate } from '../../profiles/entities/unit-product-rate.entity';
import { ValuationRate } from '../../profiles/entities/valuation-rate.entity';
import { ProfileResolution } from '../../profiles/profile-resolution.service';
import {
  CAPACITY_MODELS,
  RATE_TIMEBASES,
} from '../../domain/profiles/profile.types';

const UUID_OR_NULL = { type: String, format: 'uuid', nullable: true } as const;
const INSTANT_OR_NULL = {
  type: String,
  format: 'date-time',
  nullable: true,
} as const;
const TEXT_OR_NULL = { type: String, nullable: true } as const;

/** Fields of every versioned record view; Swagger classes from here down (P7 review M7). */
export class VersionFields {
  @ApiProperty() version: number;
  @ApiProperty({ example: 'approved' }) state: string;
  @ApiProperty({ format: 'date-time' }) effectiveFrom: string;
  @ApiProperty({
    ...INSTANT_OR_NULL,
    description: 'exclusive end; null = open-ended',
  })
  effectiveTo: string | null;
  @ApiProperty({
    ...UUID_OR_NULL,
    description:
      "the draft's author: requires another approver unless SuperAdmin (403 SEPARATION_OF_DUTIES)",
  })
  createdBy: string | null;
  @ApiProperty(UUID_OR_NULL) approvedBy: string | null;
  @ApiProperty(INSTANT_OR_NULL) approvedAt: string | null;
  // item 1.3, owner decision 2026-10-16
  @ApiProperty({
    description: 'approved by its own author: a SuperAdmin self-approval',
  })
  selfDecided: boolean;
  // X-4, page 53 Ask 53.1
  @ApiProperty({
    description:
      'the approved version whose validity contains now; at most one per family',
  })
  inForce: boolean;
  @ApiProperty() rowVersion: number;
  @ApiProperty({ format: 'date-time' }) createdAt: string;
  @ApiProperty({ format: 'date-time' }) updatedAt: string;
}

/** v1 values of a seeded profile, for review only (`standardRate` = unconfirmed legacy cost, D08). */
export class LegacyProfileValuesView implements LegacyProfileValues {
  @ApiProperty(TEXT_OR_NULL) capacity: string | null;
  @ApiProperty(TEXT_OR_NULL) capacityUom: string | null;
  @ApiProperty(TEXT_OR_NULL) idealCycleTime: string | null;
  @ApiProperty(TEXT_OR_NULL) standardRate: string | null;
  @ApiProperty({ enum: ['unconfirmed_legacy_cost'] })
  standardRateStatus: 'unconfirmed_legacy_cost';
}

export class ProfileV2View extends VersionFields {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ format: 'uuid' }) unitId: string;
  @ApiProperty({ format: 'uuid' }) productId: string;
  @ApiProperty() operatingMode: string;
  @ApiProperty(TEXT_OR_NULL) quantityUom: string | null;
  @ApiProperty({ ...TEXT_OR_NULL, enum: RATE_TIMEBASES })
  rateTimebase: string | null;
  @ApiProperty({ enum: CAPACITY_MODELS }) capacityModel: string;
  @ApiProperty(UUID_OR_NULL) actualsPolicyId: string | null;
  @ApiProperty(UUID_OR_NULL) oeePolicyId: string | null;
  @ApiProperty(UUID_OR_NULL) valuationPolicyId: string | null;
  @ApiProperty({ type: 'object', additionalProperties: true, nullable: true })
  productMixConstraints: Record<string, unknown> | null;
  @ApiProperty({ type: LegacyProfileValuesView, nullable: true })
  legacy: LegacyProfileValues | null;
}

/** A rate copied onto a superseding version (7.3a, P07). */
export class CarriedRateV2View {
  @ApiProperty({ description: 'the rate kind, or the valuation basis' })
  kind: string;
  @ApiProperty({
    format: 'uuid',
    description: 'the carried copy (a rate or a valuation rate)',
  })
  rateId: string;
}

/** Answer of the profile approve: the version, and the predecessor's rates carried over on a supersede. */
export class ProfileApprovedV2View extends ProfileV2View {
  @ApiProperty({
    type: [CarriedRateV2View],
    description: 'the rates carried over on a supersede; empty without',
  })
  carriedRates: CarriedRateV2View[];
}

export interface RateV2View extends VersionFields {
  id: string;
  profileId: string;
  rateKind: string;
  rate: string;
  timebase: string;
  /** rate per second, decimal (8 places) */
  ratePerSecond: string;
  source: string;
  externalId: string | null;
  rateImportId: string | null;
}

export interface ValuationRateV2View extends VersionFields {
  id: string;
  profileId: string | null;
  impactCodeId: string | null;
  basis: string;
  value: string;
  /** null for a ratio basis (`rework_yield`: recovered per reworked quantity) */
  currency: string | null;
  perUom: string;
}

export interface RateImportV2View {
  id: string;
  kind: string;
  externalId: string;
  revision: number;
  fileRef: string | null;
  state: string;
  counts: RateImportCounts | null;
  report: ImportRowError[];
  importedBy: string | null;
  createdAt: string;
  finishedAt: string | null;
  /** who approved or returned the import and when (owner D24, page 53 Ask 53.2); null while it waits */
  decidedBy: string | null;
  decidedAt: string | null;
  /** the reason a returned import was sent back */
  returnReason: string | null;
}

export interface ProfileResolutionV2View {
  profile: ProfileV2View | null;
  /** `no_profile` when no approved profile is in force (consumers report null KPIs, T41) */
  reason: string | null;
  rates: Record<string, RateV2View>;
}

/** Canonical decimal string (no trailing zeros), whether the driver returned text or a number. */
export function decimalText(value: string | number): string {
  const parsed = toDec(value);
  return parsed ? formatDec(parsed) : String(value);
}

function iso(value: Date | null): string | null {
  return value ? value.toISOString() : null;
}

export function versionFields(row: {
  version: number;
  state: string;
  effectiveFrom: Date;
  effectiveTo: Date | null;
  createdBy: string | null;
  approvedBy: string | null;
  approvedAt: Date | null;
  rowVersion: number;
  createdAt: Date;
  updatedAt: Date;
}): VersionFields {
  return {
    version: row.version,
    state: row.state,
    effectiveFrom: row.effectiveFrom.toISOString(),
    effectiveTo: iso(row.effectiveTo),
    createdBy: row.createdBy,
    approvedBy: row.approvedBy,
    approvedAt: iso(row.approvedAt),
    selfDecided: versionSelfApproved(row),
    inForce: versionInForce(row, new Date()),
    rowVersion: row.rowVersion,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function toProfileView(profile: ProductionProfile): ProfileV2View {
  return {
    id: profile.id,
    unitId: profile.unitId,
    productId: profile.productId,
    operatingMode: profile.operatingMode,
    quantityUom: profile.quantityUom,
    rateTimebase: profile.rateTimebase,
    capacityModel: profile.capacityModel,
    actualsPolicyId: profile.actualsPolicyId,
    oeePolicyId: profile.oeePolicyId,
    valuationPolicyId: profile.valuationPolicyId,
    productMixConstraints: profile.productMixConstraints,
    legacy: profile.legacyValues,
    ...versionFields(profile),
  };
}

export function toRateView(rate: UnitProductRate): RateV2View {
  return {
    id: rate.id,
    profileId: rate.profileId,
    rateKind: rate.rateKind,
    rate: decimalText(rate.rate),
    timebase: rate.timebase,
    ratePerSecond: formatRate(ratePerSecond(rate)),
    source: rate.source,
    externalId: rate.externalId,
    rateImportId: rate.rateImportId,
    ...versionFields(rate),
  };
}

export function toValuationRateView(rate: ValuationRate): ValuationRateV2View {
  return {
    id: rate.id,
    profileId: rate.profileId,
    impactCodeId: rate.impactCodeId,
    basis: rate.basis,
    value: decimalText(rate.value),
    currency: rate.currency,
    perUom: rate.perUom,
    ...versionFields(rate),
  };
}

export function toRateImportView(job: RateImport): RateImportV2View {
  return {
    id: job.id,
    kind: job.kind,
    externalId: job.externalId,
    revision: job.revision,
    fileRef: job.fileRef,
    state: job.state,
    counts: job.counts,
    report: job.report ?? [],
    importedBy: job.importedBy,
    createdAt: job.createdAt.toISOString(),
    finishedAt: iso(job.finishedAt),
    decidedBy: job.decidedBy ?? null,
    decidedAt: iso(job.decidedAt ?? null),
    returnReason: job.returnReason ?? null,
  };
}

export function toResolutionView(
  resolution: ProfileResolution,
): ProfileResolutionV2View {
  return {
    profile: resolution.profile ? toProfileView(resolution.profile) : null,
    reason: resolution.reason,
    rates: Object.fromEntries(
      Object.entries(resolution.rates).map(([kind, rate]) => [
        kind,
        toRateView(rate),
      ]),
    ),
  };
}
