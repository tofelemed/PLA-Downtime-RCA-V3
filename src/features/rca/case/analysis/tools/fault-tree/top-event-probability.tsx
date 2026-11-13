import type { FaultTreeRecord } from '@/api/v2/types/rca-analyses';
import { formatSignificant } from '@/features/ux-kit/format/decimal';
import { localizeNumber, useCalendarPreference } from '@/lib/dates';

const REASONS: Readonly<Record<string, string>> = {
  probability_missing: 'a basic event has no probability',
  no_single_top_event: 'the tree needs exactly one top node',
  not_a_tree: 'some nodes are not connected to the top node, or form a loop',
  gate_without_inputs: 'a gate has no inputs',
  ambiguous_event: 'an intermediate event has several inputs without a gate',
};

type Result = Pick<FaultTreeRecord, 'topEventProbability' | 'topEventProbabilityReason'>;

/**
 * RCA-06: the top-event probability computed for the saved tree, as one fact line under the drawing (page 19 ruling 28);
 * its basis (saved tree, independent basic events) and that minimal cut sets are not computed are in the method's help.
 */
export function TopEventProbability({ record }: { record: Result | null }) {
  const { digits } = useCalendarPreference();
  if (!record) return null;
  const { topEventProbability: p, topEventProbabilityReason: reason } = record;
  const text = p === null ? `Not available: ${REASONS[reason ?? ''] ?? 'the tree cannot be computed'}` : localizeNumber(`${formatSignificant(p * 100, 4)} %`, digits);
  return (
    <p className="text-sm" data-testid="ft-top-probability">
      Top event probability: <span className="font-medium">{text}</span>
    </p>
  );
}
