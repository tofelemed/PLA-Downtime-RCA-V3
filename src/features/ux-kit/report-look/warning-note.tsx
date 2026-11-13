import type { ReactNode } from 'react';
import { StatusIcon } from '@/lib/icons';
import { cn } from '@/lib/utils';

export interface WarningNoteProps {
  /** the bold lead, e.g. "Totals are incomplete:" */
  lead: string;
  children: ReactNode;
  testId?: string;
  /** opt-in: the one action that resolves the note (e.g. "Load more stops"), at the note's end; it wraps under the text when narrow */
  action?: ReactNode;
  /**
   * opt-in: `div` when the note holds block content such as a list (page 19's re-evaluate notice with its
   * recommendations, ruling 7); a paragraph cannot hold one. Default `p`.
   */
  as?: 'p' | 'div';
}

/**
 * One warning note above a card's figures (owner page rules: one note instead of several panels): a warning
 * start-edge bar, the warning glyph, a bold lead and the facts. Used for incomplete totals and mixed units.
 */
export function WarningNote({ lead, children, testId, action, as = 'p' }: WarningNoteProps) {
  const Note = as;
  const Body = as === 'p' ? 'span' : 'div';
  return (
    <Note data-testid={testId} role="status" className={cn('flex items-start gap-2 rounded-md border-l-[3px] border-status-warning-fg bg-status-warning-bg px-3 py-2 text-sm text-status-warning-fg', action && 'flex-wrap')}>
      <StatusIcon.warning aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
      <Body className={action ? 'min-w-0 flex-1 basis-60' : as === 'div' ? 'min-w-0 flex-1 space-y-2' : undefined}>
        <strong>{lead}</strong> {children}
      </Body>
      {action}
    </Note>
  );
}
