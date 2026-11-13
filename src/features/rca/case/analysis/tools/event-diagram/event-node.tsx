import { Handle, Position, type NodeProps } from 'reactflow';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { cn } from '@/lib/utils';
import { useRcaFormat } from '../../../../use-rca-format';
import type { EventNodeData } from './diagram-model';

/**
 * One event on the diagram canvas: what, kind, when (short plant form, ruling 30), where and severity; connect from the
 * bottom handle. Severity is a classification: one neutral badge with its word for every level, never the alarm red
 * (R-1, page 19 Ask 2; design system §13 rule 6).
 */
export function EventNode({ data, selected }: NodeProps<EventNodeData>) {
  const { shortDateTime } = useRcaFormat();
  return (
    <div className={cn('w-56 rounded border bg-background p-2 text-xs shadow-sm', selected && 'ring-2 ring-ring')}>
      <Handle type="target" position={Position.Top} />
      <p className="text-sm font-medium">{data.label}</p>
      <p className="text-muted-foreground">
        {data.type ?? 'Event'}
        {data.timestamp ? ` · ${shortDateTime(data.timestamp)}` : ''}
      </p>
      {data.asset && <p>{data.asset}</p>}
      {data.description && <p className="line-clamp-3 text-muted-foreground">{data.description}</p>}
      {data.severity && (
        <StatusBadge tone="neutral" className="mt-1" data-testid="event-severity">
          {data.severity}
        </StatusBadge>
      )}
      <Handle type="source" position={Position.Bottom} />
    </div>
  );
}
