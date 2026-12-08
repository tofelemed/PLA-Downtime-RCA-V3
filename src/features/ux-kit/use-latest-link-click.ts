import type { MouseEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLatestLocation, type AddressParts } from './use-latest-search-params';

/** A plain left click (no modifier), the only one a link may take over; the others keep the browser's own behaviour. */
const isPlainClick = (event: MouseEvent<HTMLAnchorElement>) => event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

/**
 * A link that keeps the scope builds its `to` from the last render, so a band change still on its way to the address
 * was lost on click (filter race). The click handler this returns builds the target again from the address as it is
 * now and navigates there; the rendered `to` stays for the href (open in a new tab, copy link).
 */
export function useLatestLinkClick() {
  const latestLocation = useLatestLocation();
  const navigate = useNavigate();
  return (build: (address: AddressParts) => string, state?: unknown) => (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.defaultPrevented || !isPlainClick(event)) return;
    event.preventDefault();
    navigate(build(latestLocation()), { state });
  };
}
