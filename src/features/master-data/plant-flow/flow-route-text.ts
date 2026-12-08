import type { FlowRouteView } from '@/api/v2/types/plant-model';

/** D-P7-7: what the route form and help say about upstream slowdowns (P6 removed the yield factor). */
export const PROPORTIONAL_SUPPLY_TEXT = 'An upstream slowdown passes on in proportion: there is no yield factor.';

/** "Required feed" for a feed without a share, "Feed, share 0.5" with one, "Alternate". */
export function roleText(route: Pick<FlowRouteView, 'routeRole' | 'feedShare'>): string {
  if (route.routeRole === 'alternate') return 'Alternate';
  return route.feedShare === null ? 'Required feed' : `Feed, share ${route.feedShare}`;
}

/** A route with a buffer between its units: a name, a usable inventory or an operating level. */
export const isBuffered = (route: FlowRouteView): boolean => Boolean(route.bufferName || route.usableInventory || route.maxOperatingLevel);

/** The buffer's name, "Buffer" when unnamed, or "Direct (no buffer)" (page 48 ruling 15). */
export const bufferNameText = (route: FlowRouteView): string => route.bufferName ?? (isBuffered(route) ? 'Buffer' : 'Direct (no buffer)');
