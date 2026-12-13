import { useCallback, useLayoutEffect, useRef, type ForwardedRef } from 'react';

/** The text of the elements an `aria-describedby` names, joined (the disabled reason a caller wired to the button). */
function describedText(ids: string): string {
  return ids
    .split(/\s+/)
    .map((id) => document.getElementById(id)?.textContent?.trim() ?? '')
    .filter(Boolean)
    .join(' ');
}

/**
 * Owner 13 Dec 2026: a blocked button says why on hover. While the button is disabled and has no `title` of its own, its
 * `aria-describedby` reason (the `DisabledReason` beside it) becomes its tooltip; enabled again, the tooltip goes.
 */
export function useDisabledTitle(forwarded: ForwardedRef<HTMLButtonElement>, disabled: boolean | undefined, describedBy: string | undefined, title: string | undefined) {
  const inner = useRef<HTMLButtonElement | null>(null);
  useLayoutEffect(() => {
    const node = inner.current;
    if (!node || title !== undefined) return;
    const reason = disabled && describedBy ? describedText(describedBy) : '';
    if (reason) node.title = reason;
    else node.removeAttribute('title');
  });
  return useCallback(
    (node: HTMLButtonElement | null) => {
      inner.current = node;
      if (typeof forwarded === 'function') forwarded(node);
      else if (forwarded) forwarded.current = node;
    },
    [forwarded],
  );
}
