import { createContext, useContext, useEffect, useRef } from 'react';

/** The save button of a tool, shown in the sub page's head (P03 D16): its words, whether and why it is closed. */
export interface ToolSaveAction {
  label: string;
  disabled: boolean;
  /** why it is closed (shown on hover); null when it can save */
  reason: string | null;
  busy: boolean;
  run: () => void;
}

/** What a tool's save bar knows about its record: unsaved changes, a save just made, the last saved time, its button. */
export interface ToolSaveView {
  dirty: boolean;
  justSaved: boolean;
  updatedAt: string | null;
  /** the save button for the head; absent on a read-only investigation */
  action?: ToolSaveAction | null;
}

/**
 * The head of a tool page (page 19 ruling 24, P03 D16): the save bar at the card's foot reports its state and its
 * button here, and the head shows them (save state beside the title, Save at the right end). Without a head (a tool
 * rendered on its own) the bar shows both itself.
 */
export const ToolHeadContext = createContext<((view: ToolSaveView | null) => void) | null>(null);

/** Reports the save state and button to the head while mounted; true when there is a head to show them. */
export function useReportToHead({ dirty, justSaved, updatedAt, action }: ToolSaveView): boolean {
  const report = useContext(ToolHeadContext);
  const run = useRef(action?.run);
  useEffect(() => {
    run.current = action?.run;
  });
  const label = action?.label;
  const disabled = action?.disabled ?? true;
  const reason = action?.reason ?? null;
  const busy = action?.busy ?? false;
  const hasAction = Boolean(action);
  useEffect(() => {
    const headAction = hasAction && label !== undefined ? { label, disabled, reason, busy, run: () => run.current?.() } : null;
    report?.({ dirty, justSaved, updatedAt, action: headAction });
  }, [report, dirty, justSaved, updatedAt, hasAction, label, disabled, reason, busy]);
  useEffect(() => () => report?.(null), [report]);
  return report !== null;
}
