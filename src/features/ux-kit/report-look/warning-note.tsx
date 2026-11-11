import type { ReactNode } from 'react';
import { StatusIcon } from '@/lib/icons';

export interface WarningNoteProps {
  /** the bold lead, e.g. "Totals are incomplete:" */
  lead: string;
  children: ReactNode;
  testId?: string;
}

/**
 * One warning note above a card's figures (owner page rules: one note instead of several panels): a warning
 * start-edge bar, the warning glyph, a bold lead and the facts. Used for incomplete totals and mixed units.
 */
export function WarningNote({ lead, children, testId }: WarningNoteProps) {
  return (
    <p data-testid={testId} role="status" className="flex items-start gap-2 rounded-md border-l-[3px] border-status-warning-fg bg-status-warning-bg px-3 py-2 text-sm text-status-warning-fg">
      <StatusIcon.warning aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
      <span>
        <strong>{lead}</strong> {children}
      </span>
    </p>
  );
}
