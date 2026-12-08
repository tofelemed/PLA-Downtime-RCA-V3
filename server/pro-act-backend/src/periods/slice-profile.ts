import { PeriodWarning } from './entities/production-period.entity';
import type { ProfileRow } from './slice-plan';

/** The operating mode a product's profile is taken in when it has several (P08). */
export const NORMAL_MODE = 'normal';

export function inForce(profile: ProfileRow, at: Date): boolean {
  return (
    profile.effectiveFrom <= at &&
    (profile.effectiveTo === null || profile.effectiveTo > at)
  );
}

export function isProfile(
  choice: ProfileRow | PeriodWarning,
): choice is ProfileRow {
  return 'id' in choice;
}

/** The one profile of one product: its `normal` row, else its only row; several other modes are ambiguous. */
function profileOfProduct(
  rows: readonly ProfileRow[],
): ProfileRow | PeriodWarning {
  const normal = rows.find((p) => p.operatingMode === NORMAL_MODE);
  if (normal) return normal;
  if (rows.length === 1) return rows[0];
  return {
    code: 'ambiguous_operating_mode',
    message:
      'several operating modes and no plan: approve a plan to choose the mode',
    detail: {
      productId: rows[0].productId,
      operatingModes: [...new Set(rows.map((p) => p.operatingMode))].sort(),
    },
  };
}

/**
 * D-P7-3 (P08): the profile the in-force candidates give. One product → its `normal` row, else its only row;
 * one product with several non-`normal` rows → `ambiguous_operating_mode`; several products →
 * `ambiguous_default_product`; none → `no_profile`. Every approved mode counts.
 */
export function defaultProfileOf(
  candidates: readonly ProfileRow[],
): ProfileRow | PeriodWarning {
  const products = [...new Set(candidates.map((p) => p.productId))];
  if (products.length === 0) {
    return {
      code: 'no_profile',
      message:
        'no approved production profile for the unit at the period start',
    };
  }
  if (products.length > 1) {
    return {
      code: 'ambiguous_default_product',
      message:
        'several approved profiles and no accounting-baseline plan: approve a plan to choose the product',
      detail: { productIds: products },
    };
  }
  return profileOfProduct(candidates);
}

/** The in-force profile of a known product on the unit at `at` (same rule), or why there is none. */
export function productProfileOf(
  profiles: readonly ProfileRow[],
  target: { unitId: string; productId: string },
  at: Date,
): ProfileRow | PeriodWarning {
  return defaultProfileOf(
    profiles.filter(
      (p) =>
        p.unitId === target.unitId &&
        p.productId === target.productId &&
        inForce(p, at),
    ),
  );
}
