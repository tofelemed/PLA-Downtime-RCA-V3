import type { FlowRouteView } from '@/api/v2/types/plant-model';

/** A route with a buffer between its units: a name, a usable inventory or an operating level. */
export const isBuffered = (route: FlowRouteView): boolean => Boolean(route.bufferName || route.usableInventory || route.maxOperatingLevel);

/** The buffer's name, "Buffer" when unnamed, or "Direct (no buffer)" (page 48 ruling 15). */
export const bufferNameText = (route: FlowRouteView): string => route.bufferName ?? (isBuffered(route) ? 'Buffer' : 'Direct (no buffer)');
