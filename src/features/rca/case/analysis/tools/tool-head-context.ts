import { createContext, useContext, useEffect } from 'react';

/** What a tool's save bar knows about its record: unsaved changes, a save just made, the last saved time. */
export interface ToolSaveView {
  dirty: boolean;
  justSaved: boolean;
  updatedAt: string | null;
}

/**
 * The card head of a tool page (page 19 ruling 24): the save bar at the card's foot reports its state here, and the
 * head shows it as a badge. Without a head (a tool rendered on its own) the bar shows the state itself.
 */
export const ToolHeadContext = createContext<((view: ToolSaveView | null) => void) | null>(null);

/** Reports the save state to the card head while mounted; true when there is a head to show it. */
export function useReportToHead({ dirty, justSaved, updatedAt }: ToolSaveView): boolean {
  const report = useContext(ToolHeadContext);
  useEffect(() => {
    report?.({ dirty, justSaved, updatedAt });
  }, [report, dirty, justSaved, updatedAt]);
  useEffect(() => () => report?.(null), [report]);
  return report !== null;
}
