/** Routes of the Connectivity area (src/app/routes/integration.tsx); every record is deep-linkable. */
export const CONSOLE_PATH = '/connectivity';
export const NEW_CONNECTION_PATH = '/connectivity/connections/new';

/** `rejected` is the Rejected messages tab; an old `?tab=quarantine` link opens it too. */
export type ConsoleTab = 'connections' | 'rejected';

export const consolePath = (tab: ConsoleTab = 'connections'): string => (tab === 'connections' ? CONSOLE_PATH : `${CONSOLE_PATH}?tab=${tab}`);
/** The Rejected messages tab, filtered to one connection. */
export const rejectedMessagesPath = (connectionId: string): string => `${consolePath('rejected')}&connection=${encodeURIComponent(connectionId)}`;
export const connectionPath = (id: string): string => `/connectivity/connections/${id}`;
export const editConnectionPath = (id: string): string => `/connectivity/connections/${id}/edit`;
export const exceptionPath = (id: string): string => `/connectivity/quarantine/${id}`;

/** Event Hub list of the production loss events of some units (`kinds` and `units` are the list's URL filters). */
export function productionLossEventsHref(unitIds: string): string {
  const params = new URLSearchParams({ kinds: 'production_loss' });
  if (unitIds) params.set('units', unitIds);
  return `/events?${params.toString()}`;
}
