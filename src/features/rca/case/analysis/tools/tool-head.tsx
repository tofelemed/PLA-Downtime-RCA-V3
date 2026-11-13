import type { ReactNode } from 'react';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { StatusIcon } from '@/lib/icons';
import { useRcaFormat } from '../../../use-rca-format';
import type { ToolSaveView } from './tool-head-context';

/** "Saved" (success) with "Last saved 18 Oct 17:59" beside it; the badge alone right after a save that has no time. */
function SavedState({ updatedAt }: { updatedAt: string | null }) {
  const { shortDateTime } = useRcaFormat();
  return (
    <>
      <StatusBadge tone="success" icon={StatusIcon.success} data-testid="save-state" data-state="saved">
        Saved
      </StatusBadge>
      {updatedAt && <span className="text-sm text-muted-foreground">Last saved {shortDateTime(updatedAt)}</span>}
    </>
  );
}

const UNSAVED = (
  <StatusBadge tone="info" icon={StatusIcon.pending} data-testid="save-state" data-state="unsaved">
    Unsaved changes
  </StatusBadge>
);

function headContent(view: ToolSaveView | null): ReactNode {
  if (!view) return null;
  if (view.dirty) return UNSAVED;
  return view.updatedAt || view.justSaved ? <SavedState updatedAt={view.updatedAt} /> : null;
}

/** The save state in the card head: "Unsaved changes" (info) or "Saved" with the time; nothing before a first save. */
export function ToolHeadState({ view }: { view: ToolSaveView | null }) {
  return (
    <span role="status" className="inline-flex flex-wrap items-center gap-2">
      {headContent(view)}
    </span>
  );
}

/** The save state next to the save button when no card head shows it (F-6): "Saved." right after a save. */
export function BarSaveState({ dirty, justSaved, updatedAt }: ToolSaveView) {
  if (dirty) return UNSAVED;
  if (justSaved) {
    return (
      <span role="status" className="text-sm text-muted-foreground">
        Saved.
      </span>
    );
  }
  return updatedAt ? <SavedState updatedAt={updatedAt} /> : null;
}
