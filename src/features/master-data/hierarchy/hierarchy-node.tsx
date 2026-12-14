import type { MouseEvent, ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UiIcon, type AppIcon } from '@/lib/icons';
import { cn } from '@/lib/utils';
import { NAME_LINK_CLASS, TREE_GRID_CLASS, indentOf } from './record-label';

export interface HierarchyNodeProps {
  level: number;
  icon: AppIcon;
  label: string;
  /** the record's code, in its own column (one value per cell) */
  code?: string;
  /** what the node is, read out with its name ("Unit", "Asset") */
  kind: string;
  expandable: boolean;
  expanded: boolean;
  onToggle: () => void;
  /** buttons on the node's row (edit, add child, switch plant) */
  actions?: ReactNode;
  /** a status beside the name (the selected plant's badge) */
  badge?: ReactNode;
  /** opt-in (page 48 ruling 5): the name is the link to the record's page, and the whole row opens it */
  to?: string;
  /** the link's accessible name ("Open unit HDPE Extruder 1") */
  linkLabel?: string;
  children?: ReactNode;
}

/** The node's name: a link to its page when it has one, else text read with its kind. */
function NodeName({ label, kind, to, linkLabel }: Pick<HierarchyNodeProps, 'label' | 'kind' | 'to' | 'linkLabel'>) {
  if (to) {
    return (
      <Link to={to} aria-label={linkLabel} className={NAME_LINK_CLASS}>
        {label}
      </Link>
    );
  }
  return (
    <span>
      <span className="sr-only">{kind}: </span>
      {label}
    </span>
  );
}

function Disclosure({ expandable, expanded, onToggle, kind, label }: Pick<HierarchyNodeProps, 'expandable' | 'expanded' | 'onToggle' | 'kind' | 'label'>) {
  if (!expandable) return <span className="w-6 shrink-0" aria-hidden />;
  const Chevron = expanded ? UiIcon.chevronDown : UiIcon.chevronRight;
  return (
    <button
      type="button"
      className="shrink-0 rounded p-1 text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      aria-expanded={expanded}
      aria-label={`${expanded ? 'Collapse' : 'Expand'} ${kind} ${label}`}
      onClick={onToggle}
    >
      <Chevron className="h-4 w-4" aria-hidden />
    </button>
  );
}

/** A click on the row opens the record, unless it landed on one of the row's own controls (they act themselves). */
function useRowOpen(to: string | undefined) {
  const navigate = useNavigate();
  if (!to) return undefined;
  return (event: MouseEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest('a,button')) return;
    navigate(to);
  };
}

/**
 * One row of the plant hierarchy, a tree table (owner 14 Dec 2026): the name column (indent, disclosure button with
 * `aria-expanded`, icon, name, badge), the code column and the row's buttons at its end, 13 px in one weight. A row with
 * a record page opens it on a click anywhere (pointer, hover tint); the name link stays the keyboard path. Below 640 px
 * the code column folds away and the buttons wrap at the row's end. Nested lists keep the structure for screen readers.
 */
export function HierarchyNode({ level, icon: Icon, label, code, kind, expandable, expanded, onToggle, actions, badge, to, linkLabel, children }: HierarchyNodeProps) {
  const open = useRowOpen(to);
  return (
    <li>
      <div className={cn(TREE_GRID_CLASS, 'min-h-8 rounded hover:bg-muted/50', open && 'cursor-pointer')} onClick={open} data-testid="hierarchy-row">
        <div className="flex min-w-0 items-center gap-1" style={{ paddingInlineStart: indentOf(level) }}>
          <Disclosure expandable={expandable} expanded={expanded} onToggle={onToggle} kind={kind} label={label} />
          <Icon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          <span className="min-w-0 sm:truncate" data-testid="hierarchy-name">
            <NodeName label={label} kind={kind} to={to} linkLabel={linkLabel} />
          </span>
          {badge && <span className="ms-1 shrink-0">{badge}</span>}
        </div>
        <span className="hidden truncate text-muted-foreground sm:block" title={code} data-testid="hierarchy-code">
          {code && <span className="sr-only">Code: </span>}
          {code}
        </span>
        <span className="flex flex-wrap items-center justify-end gap-1" data-testid="hierarchy-actions">
          {actions}
        </span>
      </div>
      {expanded && children ? <ul>{children}</ul> : null}
    </li>
  );
}
