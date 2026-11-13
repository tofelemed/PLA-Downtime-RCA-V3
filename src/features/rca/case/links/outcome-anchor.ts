import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

/** DOM id of the Outcome card on Links & outcome: the strip's "Approved loss" opens `…/links#outcome` (page 19 Ask 5 A). */
export const OUTCOME_ANCHOR = 'outcome';

/**
 * Scrolls to the Outcome card when the URL names it (a client-side link does not scroll by itself). The Links card above
 * it grows when its rows arrive, so the scroll waits until they are `ready`.
 */
export function useScrollToOutcome(ready: boolean): void {
  const { hash } = useLocation();
  useEffect(() => {
    if (ready && hash === `#${OUTCOME_ANCHOR}`) document.getElementById(OUTCOME_ANCHOR)?.scrollIntoView?.({ block: 'start' });
  }, [hash, ready]);
}
