import { ReasonCodeUnusable } from '../../../../../domain/codes/reason-code-usable';
import { sameUom } from '../../../../../domain/units/uom';
import { ReasonWeight } from '../../../../../domain/events/reason-weights';
import { LinkedQuarantine } from '../../../../normalization/normalization-handler';
import type {
  GatewayCodeResolver,
  GatewayCodeScope,
} from '../codes/gateway-code-resolver.service';
import { Queryable } from '../codes/code-lookups';
import { PlaDeclaredMessage } from '../message-types/pla-declared';
import {
  reasonSplitInvalid,
  unknownSplitReasons,
  uomMismatch,
} from './linked-quarantines';
import { ReasonSplitItem, reasonWeightsOf } from './reason-split';

/** The coding a PLA message gives its loss: the split's columns (complete, or a partial prefill), and the rows to keep open. */
export interface PlaCoding {
  columns: { reasonCodeId?: string; reasonWeights?: ReasonWeight[] | null };
  quarantines: LinkedQuarantine[];
}

const NO_CODING: PlaCoding = { columns: {}, quarantines: [] };

/** The split as the handler reads it, or why it cannot be read: a quantity in another unit than the shortfall. */
function splitItemsOf(message: PlaDeclaredMessage): ReasonSplitItem[] | string {
  const reasons = message.reasons ?? [];
  const uom = message.shortfall.uom;
  const foreign = reasons.find(
    (item) => item.quantity && !sameUom(item.quantity.uom, uom),
  );
  if (foreign?.quantity) {
    return `Reason ${foreign.reasonCode} is in "${foreign.quantity.uom}", the shortfall in "${message.shortfall.uom}"`;
  }
  return reasons.map((item) => ({
    reasonCode: item.reasonCode,
    quantity: item.quantity?.value ?? null,
    share: item.share,
  }));
}

/** The weights as event columns: one reason alone carries no weights (D-T5); else the largest weight is primary. */
function columnsOf(weights: readonly ReasonWeight[]): PlaCoding['columns'] {
  if (weights.length === 1) {
    return { reasonCodeId: weights[0].reasonCodeId, reasonWeights: null };
  }
  const primary = weights.reduce((best, entry) =>
    Number(entry.weight) > Number(best.weight) ? entry : best,
  );
  return { reasonCodeId: primary.reasonCodeId, reasonWeights: [...weights] };
}

/**
 * The reason split of a `pla_declared` message as coding (06 §3.1, P3-6): each code through the connection's alias
 * and the code library in force at the period start. A complete split codes the loss (`reasonWeights`, the primary
 * reason the largest weight); a partial one prefills its resolved weights with no reason code, so the loss stays
 * uncoded and the rest Unaccounted (decision 15; unknown codes parked as `unknown_code`); an invalid
 * one leaves it uncoded with `reason_split_invalid`. The split itself is always kept as the `reasonSplit` fact.
 */
export async function plaCodingOf(
  codes: Pick<GatewayCodeResolver, 'reason'>,
  scope: GatewayCodeScope,
  message: PlaDeclaredMessage,
): Promise<PlaCoding> {
  if (!message.reasons) return NO_CODING;
  const items = splitItemsOf(message);
  if (typeof items === 'string') {
    return { columns: {}, quarantines: [reasonSplitInvalid(items)] };
  }
  const at = new Date(message.periodStart);
  const resolved = new Map<string, string | null>();
  const notUsable: Record<string, ReasonCodeUnusable> = {};
  for (const item of items) {
    const lookup = await codes.reason(scope, item.reasonCode, at);
    resolved.set(
      item.reasonCode,
      lookup.status === 'resolved' ? lookup.id : null,
    );
    if (lookup.status === 'unknown' && lookup.notUsable) {
      notUsable[item.reasonCode] = lookup.notUsable;
    }
  }
  const result = reasonWeightsOf(items, message.shortfall.value, resolved);
  if (result.kind === 'invalid') {
    return { columns: {}, quarantines: [reasonSplitInvalid(result.reason)] };
  }
  if (result.kind === 'weights') {
    return { columns: columnsOf(result.weights), quarantines: [] };
  }
  const unknown = items
    .map((item) => item.reasonCode)
    .filter((code) => resolved.get(code) === null);
  return {
    columns:
      result.weights.length > 0 ? { reasonWeights: [...result.weights] } : {},
    quarantines:
      unknown.length > 0 ? [unknownSplitReasons(unknown, notUsable)] : [],
  };
}

/**
 * The quantity units of the unit's approved production profiles in force at `at`. With a known product: its own
 * profiles when it has any, else the unit's generic (product-less) ones. Empty when the unit has none: nothing to
 * check against.
 */
export async function profileUomsOf(
  db: Queryable,
  target: { tenantId: string; unitId: string; productId: string | null },
  at: Date,
): Promise<string[]> {
  const rows = await db.query<
    Array<{ quantity_uom: string; product_id: string | null }>
  >(
    `SELECT DISTINCT "quantity_uom", "product_id" FROM "production_profiles"
      WHERE "tenant_id" = $1 AND "unit_id" = $2 AND "state" = 'approved' AND "quantity_uom" IS NOT NULL
        AND "effective_from" <= $3 AND ("effective_to" IS NULL OR "effective_to" > $3)
        AND ($4::uuid IS NULL OR "product_id" = $4 OR "product_id" IS NULL)`,
    [target.tenantId, target.unitId, at, target.productId],
  );
  const own = target.productId
    ? rows.filter((row) => row.product_id === target.productId)
    : [];
  const chosen = own.length > 0 ? own : rows;
  return [...new Set(chosen.map((row) => row.quantity_uom))];
}

/** `uom_mismatch` when the unit's profiles count in other units than the message (ignoring case and spaces, 5.4). */
export function uomCheckOf(
  uoms: readonly string[],
  delivered: string,
): LinkedQuarantine | null {
  if (uoms.length === 0) return null;
  const matches = uoms.some((uom) => sameUom(uom, delivered));
  return matches ? null : uomMismatch(delivered, uoms);
}
