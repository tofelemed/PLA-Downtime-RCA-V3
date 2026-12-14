import { Link } from 'react-router-dom';
import type { TaskView } from '@/api/v2/types/administration';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { labelOf, TASK_LINK_LABELS } from '@/features/ux-kit/labels';
import { LINK_CLASS } from '@/features/ux-kit/link-class';
import { cn } from '@/lib/utils';
import { actionHrefOf } from '@/features/rca/model/action-anchor';

/** Where a linked record opens (only links with a screen of their own). */
export function linkTargetOf(task: Pick<TaskView, 'linkType' | 'linkId' | 'rcaActionId'>): string | null {
  if (task.linkType !== 'RCA' || !task.linkId) return null;
  const casePath = `/rca/${encodeURIComponent(task.linkId)}`;
  return task.rcaActionId ? actionHrefOf(task.linkId, task.rcaActionId) : casePath;
}

/**
 * The linked record: "Investigation" / "Investigation action" open there with the exit glyph (page 27 ruling 15); the
 * other types are text; "Not linked" without a link, as "No due date" in the same table.
 */
export function LinkedTo({ task }: { task: Pick<TaskView, 'linkType' | 'linkId' | 'rcaActionId'> }) {
  if (!task.linkType) return <span className="text-muted-foreground">Not linked</span>;
  const linked = labelOf(TASK_LINK_LABELS, task.linkType);
  const label = task.linkType === 'RCA' && task.rcaActionId ? `${linked} action` : linked;
  const target = linkTargetOf(task);
  if (!target) return <span>{label}</span>;
  return (
    <Link to={target} className={cn(LINK_CLASS, 'whitespace-nowrap font-medium')} onClick={(event) => event.stopPropagation()}>
      {label}
      <ExitGlyph />
    </Link>
  );
}
