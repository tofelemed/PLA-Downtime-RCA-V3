import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { UiIcon, type AppIcon } from '@/lib/icons';
import { NAME_LINK_CLASS } from './record-label';

export interface HierarchyNodeProps {
  level: number;
  icon: AppIcon;
  label: string;
  /** what the node is, read out with its name ("Unit", "Asset") */
  kind: string;
  expandable: boolean;
  expanded: boolean;
  onToggle: () => void;
  /** buttons on the node's row (edit, add child, switch plant) */
  actions?: ReactNode;
  /** a status beside the name (the selected plant's badge) */
  badge?: ReactNode;
  /** opt-in (page 48 ruling 5): the name is the link to the record's page */
  to?: string;
  /** the link's accessible name ("Open unit Extruder1 — HDPE Extruder 1") */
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

/**
 * One row of the plant hierarchy: a disclosure button (`aria-expanded`) when it has children, the node's name (a link to
 * its page on unit and asset rows) and its actions at the row's end. A row too narrow for them wraps the actions to a
 * second line, still at the end, so they read as the row's and not as a child; below 640 px a name never truncates
 * (page 48 ruling 7, UI review 48.4). Nested lists keep the structure for screen readers.
 */
export function HierarchyNode({ level, icon: Icon, label, kind, expandable, expanded, onToggle, actions, badge, to, linkLabel, children }: HierarchyNodeProps) {
  const Chevron = expanded ? UiIcon.chevronDown : UiIcon.chevronRight;
  return (
    <li>
      <div className="flex min-h-9 flex-wrap items-center gap-1 rounded hover:bg-muted/50" style={{ paddingLeft: level * 20 }}>
        {expandable ? (
          <button
            type="button"
            className="rounded p-1 text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-expanded={expanded}
            aria-label={`${expanded ? 'Collapse' : 'Expand'} ${kind} ${label}`}
            onClick={onToggle}
          >
            <Chevron className="h-4 w-4" aria-hidden />
          </button>
        ) : (
          <span className="w-6" aria-hidden />
        )}
        <Icon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
        <span className="min-w-0 text-sm sm:truncate" data-testid="hierarchy-name">
          <NodeName label={label} kind={kind} to={to} linkLabel={linkLabel} />
        </span>
        {badge && <span className="ml-1 shrink-0">{badge}</span>}
        {actions && (
          <span className="ms-auto flex max-w-full shrink-0 flex-wrap items-center justify-end gap-1 pe-1 sm:whitespace-nowrap" data-testid="hierarchy-actions">
            {actions}
          </span>
        )}
      </div>
      {expanded && children ? <ul>{children}</ul> : null}
    </li>
  );
}
