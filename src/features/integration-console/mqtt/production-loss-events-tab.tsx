/** Event Hub list of the production loss events of one unit (`kinds` and `units` are the list's URL filters). */
export function productionLossEventsHref(unitId: string): string {
  const params = new URLSearchParams({ kinds: 'production_loss' });
  if (unitId) params.set('units', unitId);
  return `/events?${params.toString()}`;
}
