import { LinkedQuarantine } from '../../../../normalization/normalization-handler';

/**
 * The rows a PLA event keeps open beside it: the event is stored, and the split or figures the plant must fix are
 * parked with the message's own field name. Unknown reason, equipment or product codes open no row (12 Dec 2026):
 * the event is stored without them and the delivered code stays in its source facts.
 */

/** A PLA split that cannot be applied (above the shortfall, a reason twice, …): the loss stays uncoded. */
export function reasonSplitInvalid(reason: string): LinkedQuarantine {
  return {
    errorCode: 'reason_split_invalid',
    detail: {
      reason: `${reason}; the loss was stored uncoded with the split kept as sent`,
      field: 'reasons',
    },
  };
}

/** Declared figures in another unit than the unit's production profile: stored unconverted. */
export function uomMismatch(
  delivered: string,
  expected: readonly string[],
): LinkedQuarantine {
  return {
    errorCode: 'uom_mismatch',
    detail: {
      reason: `The figures are in "${delivered}" but the unit's production profile counts in ${expected.map((uom) => `"${uom}"`).join(', ')}; stored unconverted and held out of the declared ledger`,
      field: 'shortfall_t',
      delivered,
      expected: [...expected],
    },
  };
}
