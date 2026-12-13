import { createContext, useMemo, useState } from 'react';

/** Where a view's own controls go: the page's filter row (its fields after the revision, its action at the row's end). */
export interface ViewSlotTargets {
  fields: HTMLElement | null;
  action: HTMLElement | null;
}

/** The two places in the filter row, and the refs that fill them in. */
export interface ViewSlots {
  targets: ViewSlotTargets;
  fieldsRef: (element: HTMLElement | null) => void;
  actionRef: (element: HTMLElement | null) => void;
}

/** Null where the page has no filter row of views (a view's fields then stay where the view puts them). */
export const ViewSlotsContext = createContext<ViewSlotTargets | null>(null);

/** The filter row's two places, set once the row is on screen. */
export function useViewSlots(): ViewSlots {
  const [fields, fieldsRef] = useState<HTMLElement | null>(null);
  const [action, actionRef] = useState<HTMLElement | null>(null);
  const targets = useMemo(() => ({ fields, action }), [fields, action]);
  return { targets, fieldsRef, actionRef };
}
