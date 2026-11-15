import { useState, type ReactNode } from 'react';
import { InlineError } from '@/features/ux-kit/errors/inline-error';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { UiIcon } from '@/lib/icons';
import { cn } from '@/lib/utils';
import type { RcaCauseView, RecordStatusFilter } from '../api/master-data-types';
import { RCA_CAUSES } from '../api/record-resource';
import { useRecordLookup } from '../api/use-record-queries';
import { RecordStatusBadge } from '../components/record-status-badge';
import { CauseActions, type CauseAction } from './cause-actions';
import { CauseDescription } from './cause-description';
import { indentOf, UNDER_NAME_CLASS } from './tree-indent';

export interface CauseNodeProps {
  cause: RcaCauseView;
  depth: number;
  status: RecordStatusFilter;
  canWrite: boolean;
  onAction: (cause: RcaCauseView, action: CauseAction) => void;
}

const ROW_HOVER = 'rounded hover:bg-muted/50';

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

interface CauseRowProps {
  cause: RcaCauseView;
  depth: number;
  /** the disclosure button, or its empty slot */
  toggle: ReactNode;
  /** the writers' actions, or nothing */
  actions: ReactNode;
}

/**
 * A wide row (page 54 rulings 9, 10; UI review 54.6): the code in a fixed-width mono column, truncated with its title,
 * so the names line up at each level; the name, the category badge and "Retired"; the description under the name.
 */
function WideCauseRow({ cause, depth, toggle, actions }: CauseRowProps) {
  return (
    <div className={cn('flex min-h-9 items-center gap-2', ROW_HOVER)} style={{ paddingLeft: indentOf(depth, true) }} data-testid="cause-node-row">
      {toggle}
      <span className="w-44 shrink-0 truncate font-mono text-xs text-muted-foreground" title={cause.code}>
        {cause.code}
      </span>
      <span className="min-w-0 flex-1 py-1">
        <span className="flex min-w-0 items-center gap-2">
          <span className="min-w-0 truncate text-sm font-medium" title={cause.name}>
            {cause.name}
          </span>
          <CauseBadges cause={cause} />
        </span>
        <CauseDescription cause={cause} />
      </span>
      {actions}
    </div>
  );
}

/**
 * Below 640 px (UI review 54.4): line 1 the name (never truncated) with the actions at its end; line 2 code · category ·
 * Retired across the row under the actions, so the category stays on line 2; then the description.
 */
function PhoneCauseRow({ cause, depth, toggle, actions }: CauseRowProps) {
  return (
    <div className={ROW_HOVER} style={{ paddingLeft: indentOf(depth, false) }}>
      <div className="flex min-h-9 items-center gap-2" data-testid="cause-node-row">
        {toggle}
        <span className="min-w-0 flex-1 py-1 text-sm font-medium">{cause.name}</span>
        {actions}
      </div>
      <div className={cn('flex flex-wrap items-center gap-2 pb-1', UNDER_NAME_CLASS)} data-testid="cause-node-meta">
        <span className="font-mono text-xs text-muted-foreground">{cause.code}</span>
        <CauseBadges cause={cause} />
      </div>
      <CauseDescription cause={cause} className={cn('pb-1', UNDER_NAME_CLASS)} />
    </div>
  );
}

/** One cause with its sub-causes, loaded when the node is expanded. */
export function CauseNode({ cause, depth, status, canWrite, onAction }: CauseNodeProps) {
  const [expanded, setExpanded] = useState(false);
  const wide = useMediaQuery('(min-width: 640px)', true);
  const Chevron = expanded ? UiIcon.chevronDown : UiIcon.chevronRight;
  const expandable = cause.activeChildren > 0 || status !== 'active';
  const toggle = expandable ? (
    <button
      type="button"
      className="shrink-0 rounded p-1 text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      aria-expanded={expanded}
      aria-label={`${expanded ? 'Collapse' : 'Expand'} ${cause.name}`}
      onClick={() => setExpanded((open) => !open)}
    >
      <Chevron className="h-4 w-4" aria-hidden />
    </button>
  ) : (
    <span className="w-6 shrink-0" aria-hidden />
  );
  const actions = canWrite && (
    <span className="ml-auto shrink-0">
      <CauseActions cause={cause} onAction={onAction} />
    </span>
  );
  const Row = wide ? WideCauseRow : PhoneCauseRow;
  return (
    <li>
      <Row cause={cause} depth={depth} toggle={toggle} actions={actions} />
      {expanded && (
        <ul>
          <SubCauses parentId={cause.id} depth={depth + 1} status={status} canWrite={canWrite} onAction={onAction} />
        </ul>
      )}
    </li>
  );
}
