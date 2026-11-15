import { useState, type ReactNode } from 'react';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { IconButton } from '@/features/ux-kit/icon-button';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { ActionIcon, UiIcon } from '@/lib/icons';
import { cn } from '@/lib/utils';
import type { LogicTreeNode } from '../api/master-data-types';
import { indentOf, UNDER_NAME_CLASS } from './tree-indent';

export type NodeAction = 'addChild' | 'edit' | 'up' | 'down' | 'move' | 'delete';

export interface LogicTreeRowProps {
  node: LogicTreeNode;
  depth: number;
  editable: boolean;
  onAction: (node: LogicTreeNode, action: NodeAction) => void;
}

/** A node's description and older-format note, read-only under its name on the row's indent (page 54 Ask 54.4, owner D24). */
function NodeDetail({ node }: { node: LogicTreeNode }) {
  if (!node.description && !node.note) return null;
  return (
    <div className={cn('space-y-0.5 pb-1 text-xs text-muted-foreground', UNDER_NAME_CLASS)} data-testid="node-detail">
      {node.description && <p>{node.description}</p>}
      {node.note && <p>Note: {node.note}</p>}
    </div>
  );
}

/** Add sub-node and edit as buttons; move up, move down, move under and delete in a keyboard-operable menu. */
function NodeActions({ node, onAction }: Pick<LogicTreeRowProps, 'node' | 'onAction'>) {
  return (
    <span className="ml-auto flex shrink-0 items-center">
      <IconButton icon={ActionIcon.add} label={`Add a sub-node to ${node.name}`} onClick={() => onAction(node, 'addChild')} />
      <IconButton icon={ActionIcon.edit} label={`Edit ${node.name}`} onClick={() => onAction(node, 'edit')} />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <IconButton icon={ActionIcon.more} label={`More actions for ${node.name}`} tooltip={false} />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => onAction(node, 'up')}>Move up</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => onAction(node, 'down')}>Move down</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => onAction(node, 'move')}>Move under…</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem className="text-destructive" onSelect={() => onAction(node, 'delete')}>
            Delete…
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </span>
  );
}

interface NodeLineProps {
  node: LogicTreeNode;
  toggle: ReactNode;
  actions: ReactNode;
}

const codeOf = (node: LogicTreeNode) => <span className="shrink-0 font-mono text-xs text-muted-foreground">{node.code}</span>;
// the category is a classification: one neutral badge (page 54 ruling 9)
const categoryOf = (node: LogicTreeNode) => <StatusBadge tone="neutral">{node.category}</StatusBadge>;

/** From 640 px: name (truncated, with its title), code in mono and the category on one line, the actions at the end. */
function WideNodeLine({ node, toggle, actions }: NodeLineProps) {
  return (
    <div className="flex min-h-9 items-center gap-2" data-testid="logic-node-row">
      {toggle}
      <span className="min-w-0 truncate text-sm font-medium" title={node.name}>
        {node.name}
      </span>
      {codeOf(node)}
      {categoryOf(node)}
      {actions}
    </div>
  );
}

/** Below 640 px, as the cause rows (UI review 54.5): the name with the actions on line 1, code · category on line 2. */
function PhoneNodeLines({ node, toggle, actions }: NodeLineProps) {
  return (
    <>
      <div className="flex min-h-9 items-center gap-2" data-testid="logic-node-row">
        {toggle}
        <span className="min-w-0 flex-1 py-1 text-sm font-medium">{node.name}</span>
        {actions}
      </div>
      <div className={cn('flex flex-wrap items-center gap-2 pb-1', UNDER_NAME_CLASS)} data-testid="logic-node-meta">
        {codeOf(node)}
        {categoryOf(node)}
      </div>
    </>
  );
}

/** One logic-tree node (with its sub-nodes), indented 20 px per level, 12 px below 640 px (page 54 ruling 10). */
export function LogicTreeRow({ node, depth, editable, onAction }: LogicTreeRowProps) {
  const [expanded, setExpanded] = useState(depth === 0);
  const wide = useMediaQuery('(min-width: 640px)', true);
  const children = node.children ?? [];
  const Chevron = expanded ? UiIcon.chevronDown : UiIcon.chevronRight;
  const toggle =
    children.length > 0 ? (
      <button
        type="button"
        className="shrink-0 rounded p-1 text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-expanded={expanded}
        aria-label={`${expanded ? 'Collapse' : 'Expand'} ${node.name}`}
        onClick={() => setExpanded((open) => !open)}
      >
        <Chevron className="h-4 w-4" aria-hidden />
      </button>
    ) : (
      <span className="w-6 shrink-0" aria-hidden />
    );
  const actions = editable && <NodeActions node={node} onAction={onAction} />;
  const Lines = wide ? WideNodeLine : PhoneNodeLines;
  return (
    <li>
      <div className="rounded hover:bg-muted/50" style={{ paddingLeft: indentOf(depth, wide) }}>
        <Lines node={node} toggle={toggle} actions={actions} />
        <NodeDetail node={node} />
      </div>
      {expanded && children.length > 0 && (
        <ul>
          {children.map((child) => (
            <LogicTreeRow key={child.id} node={child} depth={depth + 1} editable={editable} onAction={onAction} />
          ))}
        </ul>
      )}
    </li>
  );
}
