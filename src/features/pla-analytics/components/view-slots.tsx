import { useContext, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ViewSlotsContext, type ViewSlotTargets } from './view-slots-context';

function InSlot({ slot, children }: { slot: keyof ViewSlotTargets; children: ReactNode }) {
  const targets = useContext(ViewSlotsContext);
  if (!targets) return <div className="flex flex-wrap items-center gap-2">{children}</div>;
  const target = targets[slot];
  return target ? createPortal(children, target) : null;
}

/**
 * A view's own fields (its grouping, valuation view, event type…) in the page's one filter row, after the scope fields
 * (owner 13 Dec 2026, round 2: no filters in the card head). The view keeps their state; the row only places them.
 */
export function ViewFields({ children }: { children: ReactNode }) {
  return <InSlot slot="fields">{children}</InSlot>;
}

/** A view's action (e.g. "Downtime stops") at the right end of the page's filter row. */
export function ViewAction({ children }: { children: ReactNode }) {
  return <InSlot slot="action">{children}</InSlot>;
}
