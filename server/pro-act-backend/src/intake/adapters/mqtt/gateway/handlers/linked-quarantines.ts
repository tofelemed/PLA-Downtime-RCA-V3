import {
  ReasonCodeUnusable,
  unusableText,
} from '../../../../../domain/codes/reason-code-usable';
import { LinkedQuarantine } from '../../../../normalization/normalization-handler';

/**
 * The rows a gateway event keeps open beside it (06 §4.2): the event is stored, and the code or split the plant must
 * fix is parked with the message's own field name and the value as delivered. A connection alias (or a code-library
 * entry) fixes later messages; the open row shows what is waiting.
 */

/** An equipment code the unit does not have: the stop stays on the unit. */
export function unknownEquipment(delivered: string): LinkedQuarantine {
  return {
    errorCode: 'unknown_equipment',
    detail: {
      reason: `No equipment with code "${delivered}" on the stop's unit; the stop is kept on the unit. Bind the code (an equipment alias of the connection) for later stops`,
      field: 'equipment_code',
      delivered,
    },
  };
}

/**
 * A reason code of the stop the code library does not have (or matches twice), or one it has but that cannot be
 * used at the stop start (`notUsable`: retired, not yet effective, a parent; D-P7-5): the stop stays uncoded.
 */
export function unknownStopReason(
  delivered: string,
  notUsable?: ReasonCodeUnusable,
): LinkedQuarantine {
  if (notUsable) {
    return {
      errorCode: 'unknown_code',
      detail: {
        reason: `"${delivered}" cannot be used for this stop: ${unusableText(notUsable)}; the stop was stored uncoded`,
        field: 'reason_code',
        delivered,
        notUsable,
      },
    };
  }
  return {
    errorCode: 'unknown_code',
    detail: {
      reason: `"${delivered}" is not a reason code of this plant; the stop was stored uncoded`,
      field: 'reason_code',
      delivered,
    },
  };
}

/**
 * Reason codes of a PLA split the code library does not have, or cannot use at the period start (`notUsable` per
 * delivered code, D-P7-5): the loss stays uncoded, the split kept as a fact.
 */
export function unknownSplitReasons(
  delivered: readonly string[],
  notUsable: Readonly<Record<string, ReasonCodeUnusable>> = {},
): LinkedQuarantine {
  const named = Object.entries(notUsable);
  const why = named.length
    ? ` (not usable: ${named.map(([code, reason]) => `${code}: ${unusableText(reason)}`).join('; ')})`
    : '';
  return {
    errorCode: 'unknown_code',
    detail: {
      reason: `Not reason codes of this plant: ${delivered.join(', ')}${why}; the loss was stored uncoded`,
      field: 'reasons',
      delivered: [...delivered],
      ...(named.length ? { notUsable: { ...notUsable } } : {}),
    },
  };
}

/** A PLA split that cannot be applied (mixed kinds, above the shortfall, …): the loss stays uncoded. */
export function reasonSplitInvalid(reason: string): LinkedQuarantine {
  return {
    errorCode: 'reason_split_invalid',
    detail: {
      reason: `${reason}; the loss was stored uncoded with the split kept as sent`,
      field: 'reasons',
    },
  };
}

/** A product code the plant does not have: the `productCode` fact keeps the delivered code. */
export function unknownProduct(delivered: string): LinkedQuarantine {
  return {
    errorCode: 'unknown_product',
    detail: {
      reason: `No product with code "${delivered}" in this plant; bind the code (a product alias of the connection)`,
      field: 'product_code',
      delivered,
    },
  };
}

/** Declared figures in another unit than the unit's production profile: stored unconverted (06 §4.2). */
export function uomMismatch(
  delivered: string,
  expected: readonly string[],
): LinkedQuarantine {
  return {
    errorCode: 'uom_mismatch',
    detail: {
      reason: `The figures are in "${delivered}" but the unit's production profile counts in ${expected.map((uom) => `"${uom}"`).join(', ')}; stored unconverted and held out of the declared ledger`,
      field: 'shortfall.uom',
      delivered,
      expected: [...expected],
    },
  };
}
