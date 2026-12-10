import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * Scrolls the element the address's anchor names (`#loss-accounting`) into view once it is on the page; `ready` lets a
 * page wait until its cards have rendered. Nothing without an anchor or a matching element.
 */
export function useScrollToHash(ready = true) {
  const { hash } = useLocation();
  useEffect(() => {
    if (!ready || hash.length < 2) return;
    document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView?.({ block: 'start' });
  }, [hash, ready]);
}
