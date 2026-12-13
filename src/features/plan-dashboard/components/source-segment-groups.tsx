import type { SourceSegmentView } from '@/api/v2/types/periods';
import { labelOf } from '@/features/ux-kit/labels';
import { PlantTime } from '@/features/ux-kit/plant-time';
import { Quantity } from '@/features/ux-kit/quantity';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { ACTUALS_SOURCE_LABELS, SEGMENT_QUALITY_LABELS } from '../model/actuals-labels';
import { groupSegments, type SegmentGroup } from '../model/segment-groups';

export interface SourceSegmentGroupsProps {
  segments: readonly SourceSegmentView[];
  uom: string | null;
  timezone: string;
  signalName: (signalId: string) => string | null;
}

function sourceName(group: SegmentGroup, signalName: SourceSegmentGroupsProps['signalName']): string {
  if (group.signalId) return signalName(group.signalId) ?? 'Signal (name not available)';
  return labelOf(ACTUALS_SOURCE_LABELS, group.source);
}

function GroupSummary({ group, name }: { group: SegmentGroup; name: string }) {
  const { number } = useNumberFormat();
  const qualities = Object.entries(group.qualityCounts)
    .map(([quality, count]) => `${number(count)} ${labelOf(SEGMENT_QUALITY_LABELS, quality)}`)
    .join(', ');
  return (
    <span data-testid="segment-group-summary">
      {name} · {number(group.segments.length)} {group.segments.length === 1 ? 'segment' : 'segments'} ({qualities})
    </span>
  );
}

/**
 * The actuals' source segments grouped per source, compact (owner P02): the source's name and how many segments of
 * each quality, with the segments behind the disclosure; the source method and the coverage stand once on the card.
 * The quantities are the server's, per segment.
 */
export function SourceSegmentGroups({ segments, uom, timezone, signalName }: SourceSegmentGroupsProps) {
  const groups = groupSegments(segments);
  return (
    <div className="space-y-1" data-testid="segment-groups">
      {groups.map((group) => (
        <details key={`${group.source}|${group.method}`} data-testid="segment-group">
          <summary className="cursor-pointer">
            <GroupSummary group={group} name={sourceName(group, signalName)} />
          </summary>
          <ul className="list-disc pl-5 text-xs">
            {group.segments.map((s) => (
              <li key={`${s.from}-${s.to}`}>
                <PlantTime iso={s.from} tz={timezone} withZone={false} /> → <PlantTime iso={s.to} tz={timezone} withZone={false} /> · {labelOf(SEGMENT_QUALITY_LABELS, s.quality)} · <Quantity value={s.quantity} uom={uom} />
              </li>
            ))}
          </ul>
        </details>
      ))}
    </div>
  );
}
