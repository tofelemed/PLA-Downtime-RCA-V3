import type { BufferLevelView } from '@/api/v2/types/plant-model';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { BUFFER_LEVEL_SOURCE_LABELS, labelOf } from '@/features/ux-kit/labels';
import { Quantity } from '@/features/ux-kit/quantity';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import type { OperationTimes } from '../reliability/work-orders/work-order-times';

type Column = DataTableColumn<BufferLevelView>;

export interface BufferLevelColumnContext {
  times: OperationTimes;
  unitName: (id: string) => string;
  /** the buffer's name from the approved routes, null when the route has none */
  bufferNameOf: (level: BufferLevelView) => string | null;
}

const unitsOf = (level: BufferLevelView, unitName: (id: string) => string) => `${unitName(level.fromUnitId)} → ${unitName(level.toUnitId)}`;

/** "Demo: segregated off-grade silo S-120 · unit100 → unit200", or the units alone (page 48 ruling 19). */
const bufferText = (level: BufferLevelView, context: BufferLevelColumnContext) => {
  const name = context.bufferNameOf(level);
  const units = unitsOf(level, context.unitName);
  return name ? `${name} · ${units}` : units;
};

/** Where the level came from, in words: classification, one neutral badge (§13 rule 6). */
const sourceBadge = (level: BufferLevelView) => <StatusBadge tone="neutral">{labelOf(BUFFER_LEVEL_SOURCE_LABELS, level.source)}</StatusBadge>;

/** Ruling 20: below 640 px a level stacks: buffer name (strong) · units; "Read 14 Nov 06:10 · 38 t"; the source. */
function stackedLevel(level: BufferLevelView, context: BufferLevelColumnContext) {
  const name = context.bufferNameOf(level);
  const units = unitsOf(level, context.unitName);
  return (
    <StackedCell
      testId="buffer-level-stacked"
      lines={[
        { parts: name ? [<span key="name" className="font-medium">{name}</span>, units] : [<span key="units" className="font-medium">{units}</span>] },
        { parts: [`Read ${context.times.at(level.observedAt)}`, <Quantity key="level" value={level.level} uom={level.uom} />], keepWhole: true },
        { parts: [], badge: sourceBadge(level) },
      ]}
    />
  );
}

/** The levels table (ruling 19): Buffer · Read at · Level · Source; one stacked column below 640 px. */
export function bufferLevelColumns(context: BufferLevelColumnContext, wide: boolean): Column[] {
  if (!wide) return [{ id: 'buffer', header: 'Buffer level', cell: (l) => stackedLevel(l, context) }];
  return [
    { id: 'buffer', header: 'Buffer', cell: (l) => bufferText(l, context) },
    { id: 'at', header: 'Read at', nowrap: true, cell: (l) => context.times.at(l.observedAt) },
    { id: 'level', header: 'Level', align: 'right', nowrap: true, cell: (l) => <Quantity value={l.level} uom={l.uom} /> },
    { id: 'source', header: 'Source', cell: sourceBadge },
  ];
}
