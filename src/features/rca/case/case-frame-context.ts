import { createContext, useContext, useLayoutEffect } from 'react';

/**
 * The workspace frame's switch for sub pages (owner P03 D16): a sub page claims the frame while it is shown, and the frame
 * then draws neither its title line nor its tab row (the sub page draws "<investigation> › <page>" and the label row).
 */
export interface CaseFrameValue {
  /** called by a sub page on mount; the returned function releases the frame on unmount */
  claim: () => () => void;
}

export const CaseFrameContext = createContext<CaseFrameValue | null>(null);

/** Marks the page as a sub page of the workspace for as long as it is mounted (before paint, so nothing flickers). */
export function useClaimCaseFrame(): void {
  const frame = useContext(CaseFrameContext);
  useLayoutEffect(() => (frame ? frame.claim() : undefined), [frame]);
}
