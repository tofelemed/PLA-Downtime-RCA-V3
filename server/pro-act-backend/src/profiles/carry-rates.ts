import { EntityManager } from 'typeorm';
import { VersionState } from '../domain/profiles/profile.types';
import { ProductionProfile } from './entities/production-profile.entity';
import { UnitProductRate } from './entities/unit-product-rate.entity';
import { ValuationRate } from './entities/valuation-rate.entity';
import { recordBaselineChanges } from './profile-events';
import { nextVersion } from './versioning';

/** A rate or valuation rate seen by the carry rule: `kind` = `rate_kind`, or the valuation `basis`. */
export interface RateRow {
  kind: string;
  state: VersionState;
  effectiveFrom: Date;
  effectiveTo: Date | null;
}

/** Who wrote and approved a source row: a carried copy keeps it (P7 review M5). */
export interface ApprovalRecord {
  createdBy: string | null;
  approvedBy: string | null;
  approvedAt: Date | null;
}

/** A rate copied onto the superseding version (approve answer `carriedRates`). */
export interface CarriedRate {
  kind: string;
  rateId: string;
}

/**
 * The source rows approved and overlapping the new version's validity `[from, to)` (half-open) whose kind the target
 * has in no state (D-P7-3, P07), in time order: the rows in force at `from` and the approved changes that start later
 * (P7 review M6). A kind the new version already has, drafted, approved or retired, is the approver's choice and is
 * kept.
 */
export function ratesToCarry<T extends RateRow>(
  source: readonly T[],
  target: readonly RateRow[],
  window: { from: Date; to: Date | null },
): T[] {
  const taken = new Set(target.map((row) => row.kind));
  return source
    .filter(
      (row) =>
        row.state === 'approved' &&
        !taken.has(row.kind) &&
        (window.to === null || row.effectiveFrom < window.to) &&
        (row.effectiveTo === null || window.from < row.effectiveTo),
    )
    .sort((a, b) => a.effectiveFrom.getTime() - b.effectiveFrom.getTime());
}

/**
 * On a supersede, copies the predecessor's rates and profile valuation rates in force at the new version's start,
 * and its approved changes that start later within the new version (P7 review M6), onto it as approved rows
 * (D-P7-3, P07): effective from the later of the source row's and the new version's start to the source row's end
 * (cut at the new version's end), keeping the source row's creator, approver and approval time, each with a baseline
 * change, inside the approval's transaction. `approvedBy` (the profile's approver) records the copy as its last
 * writer; `at` is the approval instant of the injected clock. Nothing is carried when the quantity unit differs
 * (every rate is per that unit).
 */
export async function carryRates(
  manager: EntityManager,
  input: {
    from: ProductionProfile;
    to: ProductionProfile;
    approvedBy: string | null;
    at: Date;
  },
): Promise<CarriedRate[]> {
  if (input.from.quantityUom !== input.to.quantityUom) return [];
  const rates = await carryUnitRates(manager, input);
  const valuations = await carryValuationRates(manager, input);
  await recordBaselineChanges(
    manager,
    [...rates, ...valuations].map((row) => ({ row, change: 'approved' })),
  );
  return [
    ...rates.map((r) => ({ kind: r.rateKind, rateId: r.id })),
    ...valuations.map((v) => ({ kind: v.basis, rateId: v.id })),
  ];
}

type CarryInput = Parameters<typeof carryRates>[1];

async function carryUnitRates(
  manager: EntityManager,
  input: CarryInput,
): Promise<UnitProductRate[]> {
  const asRow = (r: UnitProductRate) => ({ ...r, kind: r.rateKind as string });
  const [source, target] = await Promise.all(
    [input.from.id, input.to.id].map((profileId) =>
      manager.find(UnitProductRate, { where: { profileId } }),
    ),
  );
  const carried: UnitProductRate[] = [];
  for (const row of ratesToCarry(
    source.map(asRow),
    target.map(asRow),
    windowOf(input.to),
  )) {
    const key = { profileId: input.to.id, rateKind: row.rateKind };
    carried.push(
      await manager.save(
        manager.create(UnitProductRate, {
          tenantId: input.to.tenantId,
          ...key,
          rate: row.rate,
          timebase: row.timebase,
          ...carriedFields(row, input),
          version: await nextVersion(manager, UnitProductRate, key),
          source: 'manual',
        }),
      ),
    );
  }
  return carried;
}

async function carryValuationRates(
  manager: EntityManager,
  input: CarryInput,
): Promise<ValuationRate[]> {
  const asRow = (v: ValuationRate) => ({ ...v, kind: v.basis as string });
  const [source, target] = await Promise.all(
    [input.from.id, input.to.id].map((profileId) =>
      manager.find(ValuationRate, { where: { profileId } }),
    ),
  );
  const carried: ValuationRate[] = [];
  for (const row of ratesToCarry(
    source.map(asRow),
    target.map(asRow),
    windowOf(input.to),
  )) {
    const key = {
      profileId: input.to.id,
      impactCodeId: null,
      basis: row.basis,
    };
    carried.push(
      await manager.save(
        manager.create(ValuationRate, {
          tenantId: input.to.tenantId,
          ...key,
          value: row.value,
          currency: row.currency,
          perUom: row.perUom,
          ...carriedFields(row, input),
          version: await nextVersion(manager, ValuationRate, key),
        }),
      ),
    );
  }
  return carried;
}

const windowOf = (profile: ProductionProfile) => ({
  from: profile.effectiveFrom,
  to: profile.effectiveTo,
});

/**
 * Validity and approval of a carried copy: from the later of the source's and the new version's start to the
 * source's end, cut at the version's end; the source's creator, approver and approval time (a source without an
 * approval record takes the profile's approver and the approval instant), and the profile's approver as the last
 * writer.
 */
export function carriedFields(
  row: RateRow & ApprovalRecord,
  input: {
    to: Pick<ProductionProfile, 'effectiveFrom' | 'effectiveTo'>;
    approvedBy: string | null;
    at: Date;
  },
) {
  const versionEnd = input.to.effectiveTo;
  const end =
    row.effectiveTo === null
      ? versionEnd
      : versionEnd === null || row.effectiveTo < versionEnd
        ? row.effectiveTo
        : versionEnd;
  const start =
    row.effectiveFrom > input.to.effectiveFrom
      ? row.effectiveFrom
      : input.to.effectiveFrom;
  return {
    effectiveFrom: start,
    effectiveTo: end,
    state: 'approved' as const,
    createdBy: row.createdBy,
    approvedBy: row.approvedBy ?? input.approvedBy,
    approvedAt: row.approvedAt ?? input.at,
    updatedBy: input.approvedBy,
  };
}
