import { useState } from 'react';
import { InlineError } from '@/features/ux-kit/errors/inline-error';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { UiIcon } from '@/lib/icons';
import type { RcaCauseView, RecordStatusFilter } from '../api/master-data-types';
import { RCA_CAUSES } from '../api/record-resource';
import { useRecordLookup } from '../api/use-record-queries';
import { RecordStatusBadge } from '../components/record-status-badge';
import { CauseActions, type CauseAction } from './cause-actions';

export interface CauseNodeProps {
  cause: RcaCauseView;
  depth: number;
  status: RecordStatusFilter;
  canWrite: boolean;
  onAction: (cause: RcaCauseView, action: CauseAction) => void;
}

/** The indent of one tree level: 20 px, 12 px below 640 px (page 54 ruling 11). */
const indentOf = (depth: number, wide: boolean) => depth * (wide ? 20 : 12);

function SubCauses({ parentId, ...rest }: Omit<CauseNodeProps, 'cause'> & { parentId: string }) {
  const wide = useMediaQuery('(min-width: 640px)', true);
  const children = useRecordLookup<RcaCauseView>(RCA_CAUSES, { parentId, status: rest.status, sort: 'code' });
  const style = { paddingLeft: indentOf(rest.depth, wide) + 28 };
  if (children.isLoading) {
    return <li className="py-1 text-sm text-muted-foreground" style={style}>Loading sub-causes…</li>;
  }
  if (children.isError) {
    // a failed load never reads as "no sub-causes": it says so and offers Retry (page 54 W13)
    return (
      <li className="py-1" style={style}>
        <InlineError title="Could not load the sub-causes." error={children.error} onRetry={() => void children.refetch()} />
      </li>
    );
  }
  return (
    <>
      {children.items.map((child) => (
        <CauseNode key={child.id} cause={child} {...rest} />
      ))}
    </>
  );
}

/** The category (one neutral badge) and "Retired", after the code. */
function CauseBadges({ cause }: { cause: RcaCauseView }) {
  return (
    <>
      {cause.category && <StatusBadge tone="neutral">{cause.category}</StatusBadge>}
      {!cause.isActive && <RecordStatusBadge retired />}
    </>
  );
}

/**
 * The cause's words (page 54 rulings 9, 10): code in mono, the name, the category badge and "Retired" on one line; below
 * 640 px the name on line 1 (never truncated) and code · category · status on line 2.
 */
function CauseLabel({ cause, wide }: { cause: RcaCauseView; wide: boolean }) {
  const code = <span className="font-mono text-xs text-muted-foreground">{cause.code}</span>;
  if (wide) {
    return (
      <>
        {code}
        <span className="min-w-0 truncate text-sm font-medium" title={cause.name}>
          {cause.name}
        </span>
        <CauseBadges cause={cause} />
      </>
    );
  }
  return (
    <span className="min-w-0 flex-1 py-1">
      <span className="block text-sm font-medium">{cause.name}</span>
      <span className="flex flex-wrap items-center gap-2" data-testid="cause-node-meta">
        {code}
        <CauseBadges cause={cause} />
      </span>
    </span>
  );
}

/** One cause with its sub-causes, loaded when the node is expanded. */
export function CauseNode({ cause, depth, status, canWrite, onAction }: CauseNodeProps) {
  const [expanded, setExpanded] = useState(false);
  const wide = useMediaQuery('(min-width: 640px)', true);
  const Chevron = expanded ? UiIcon.chevronDown : UiIcon.chevronRight;
  const expandable = cause.activeChildren > 0 || status !== 'active';
  return (
    <li>
      <div className="flex min-h-9 items-center gap-2 rounded hover:bg-muted/50" style={{ paddingLeft: indentOf(depth, wide) }}>
        {expandable ? (
          <button
            type="button"
            className="rounded p-1 text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-expanded={expanded}
            aria-label={`${expanded ? 'Collapse' : 'Expand'} ${cause.name}`}
            onClick={() => setExpanded((open) => !open)}
          >
            <Chevron className="h-4 w-4" aria-hidden />
          </button>
        ) : (
          <span className="w-6 shrink-0" aria-hidden />
        )}
        <CauseLabel cause={cause} wide={wide} />
        {canWrite && (
          <span className="ml-auto shrink-0">
            <CauseActions cause={cause} onAction={onAction} />
          </span>
        )}
      </div>
      {expanded && (
        <ul>
          <SubCauses parentId={cause.id} depth={depth + 1} status={status} canWrite={canWrite} onAction={onAction} />
        </ul>
      )}
    </li>
  );
}
