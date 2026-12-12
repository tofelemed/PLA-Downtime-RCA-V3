import { plural } from '../../common/helpers/plural';
import type { PeriodGrain } from '../../domain/cadence/period-grain';
import type { LossBasis } from '../../periods/loss-accounting-policy';
import { check } from './readiness-checks';
import { ReadinessCheckView } from './readiness-v2.view';

/** Open gateway mapping items on the unit's events, by kind (P3 3.4 linked quarantines). */
export interface CodeMappingCounts {
  unknown_code: number;
  unknown_equipment: number;
  unknown_product: number;
}

/**
 * `cadence` (7.8): the PLA cadence row in force; a PLA unit (declared loss accounting while a gateway connection is
 * active) without one cannot be accounted declared.
 */
export function cadenceCheck(facts: {
  cadence: { grain: PeriodGrain; fromDate: string } | null;
  plaUnit: boolean;
}): ReadinessCheckView {
  if (facts.cadence) {
    return check(
      'cadence',
      'ready',
      `PLA per ${facts.cadence.grain} from ${facts.cadence.fromDate}`,
    );
  }
  if (facts.plaUnit) {
    return check(
      'cadence',
      'needs_attention',
      'Loss accounting is declared for this unit and a gateway connection is active, but the unit has no approved PLA cadence: request one (per shift or per day).',
    );
  }
  return check('cadence', 'ready', 'Computed basis: one period per shift');
}

/**
 * `message_types` (7.8): an active gateway connection, then on a declared unit declared loss accounting (`plaUnit`),
 * on a computed unit at least one effective signal of the unit.
 */
export function messageTypesCheck(facts: {
  basis: LossBasis;
  gateways: number;
  plaUnit: boolean;
  signals: number;
}): ReadinessCheckView {
  if (facts.gateways === 0) {
    return check(
      'message_types',
      'missing',
      'No active gateway connection: add one in the guide (broker and topic prefix).',
    );
  }
  if (facts.basis === 'declared') {
    return facts.plaUnit
      ? check(
          'message_types',
          'ready',
          'An active gateway connection sends this unit’s PLA.',
        )
      : check(
          'message_types',
          'needs_attention',
          'Declared unit: approve declared loss accounting for it so the gateway’s PLA messages are used.',
        );
  }
  return facts.signals > 0
    ? check(
        'message_types',
        'ready',
        `${plural(facts.signals, 'effective signal', 'effective signals')} of this unit.`,
      )
    : check(
        'message_types',
        'needs_attention',
        'Computed unit: define at least one effective signal of this unit.',
      );
}

const MAPPING_WORDS: ReadonlyArray<[keyof CodeMappingCounts, string, string]> =
  [
    ['unknown_code', 'unknown reason code', 'unknown reason codes'],
    ['unknown_equipment', 'unknown equipment code', 'unknown equipment codes'],
    ['unknown_product', 'unknown product', 'unknown products'],
  ];

/** `code_mapping` (7.8): open unknown codes, equipment or products on the unit's events in the window. */
export function codeMappingCheck(
  counts: CodeMappingCounts,
): ReadinessCheckView {
  const parts = MAPPING_WORDS.filter(([key]) => counts[key] > 0).map(
    ([key, one, many]) => plural(counts[key], one, many),
  );
  if (parts.length === 0) {
    return check(
      'code_mapping',
      'ready',
      'No open unknown codes, equipment or products on this unit’s events.',
    );
  }
  return check(
    'code_mapping',
    'needs_attention',
    `Open items on this unit’s events: ${parts.join(', ')}`,
  );
}
