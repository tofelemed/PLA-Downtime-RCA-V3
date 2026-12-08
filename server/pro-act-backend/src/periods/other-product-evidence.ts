import { attributeOutputs } from '../domain/actuals/period/output-attribution';
import { PeriodFinding } from '../domain/actuals/period/period-actuals.types';
import { PeriodInputs } from './actuals-inputs.loader';

/** Period finding (5.3b): evidence of a product none of the period's slices carries — never dropped in silence. */
export const OTHER_PRODUCT_EVIDENCE = 'other_product_evidence';

export type EvidenceKind = 'disposition' | 'signal' | 'report_line' | 'output';

/** Count per product of the ids not in `slices`. */
function countOthers(
  productIds: ReadonlyArray<string | null>,
  slices: ReadonlySet<string>,
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const id of productIds) {
    if (id === null || slices.has(id)) continue;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return counts;
}

/**
 * 5.3b (P03): the lots, product signals, report lines and attributed outputs of the period's inputs whose product is
 * none of the period's slices — one `other_product_evidence` finding per kind and product (`detail: { kind,
 * productId, count }`), so the running product can be corrected instead of the evidence vanishing.
 */
export function otherProductFindings(
  sliceProducts: readonly string[],
  inputs: PeriodInputs,
): PeriodFinding[] {
  const slices = new Set(sliceProducts);
  const byKind: Array<[EvidenceKind, Array<string | null>]> = [
    ['disposition', (inputs.dispositions ?? []).map((lot) => lot.productId)],
    ['signal', inputs.signals.map((input) => input.signal.productId)],
    ['report_line', inputs.reportLines.map((line) => line.productId)],
    [
      'output',
      attributeOutputs(inputs.events, inputs.streamRuns ?? []).map(
        (o) => o.productId,
      ),
    ],
  ];
  return byKind.flatMap(([kind, ids]) =>
    [...countOthers(ids, slices)].map(
      ([productId, count]): PeriodFinding => ({
        code: OTHER_PRODUCT_EVIDENCE,
        severity: 'info',
        detail: { kind, productId, count },
      }),
    ),
  );
}
