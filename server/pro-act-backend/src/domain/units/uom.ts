/**
 * One way to compare units of measure (5.4, D-P5-5, decision 28): no conversion; codes compare ignoring case
 * and whitespace. `sameUom` is strict (a missing unit never matches) and serves the declared, transition and
 * P05 paths; `uomEquals` treats two missing units as equal and serves the sites that tolerate a missing unit.
 */

/** Flag: a figure has no unit of measure, so it is not used. */
export const UOM_MISSING = 'uom_missing';
/** Flag: the event's off-grade unit differs from the standard's, so the time share is used. */
export const TRANSITION_UOM_MISMATCH = 'transition_uom_mismatch';

/** All whitespace removed, lower case ('T / H' → 't/h'). */
export function normUom(uom: string): string {
  return uom.replace(/\s+/g, '').toLowerCase();
}

const present = (uom: string | null | undefined): uom is string =>
  typeof uom === 'string' && normUom(uom) !== '';

/** Strict: false when either unit is missing; else equal after `normUom`. */
export function sameUom(
  a: string | null | undefined,
  b: string | null | undefined,
): boolean {
  return present(a) && present(b) && normUom(a) === normUom(b);
}

/** Two missing units are equal; one missing is not; else `sameUom`. */
export function uomEquals(
  a: string | null | undefined,
  b: string | null | undefined,
): boolean {
  if (!present(a) && !present(b)) return true;
  return sameUom(a, b);
}

/**
 * Group key of a unit: `normUom`, null stays its own group (one unit is one group, no row summed twice). M7: a blank
 * unit is a missing one (null), never a separate '' group.
 */
export function uomKey(uom: string | null): string | null {
  return present(uom) ? normUom(uom) : null;
}
