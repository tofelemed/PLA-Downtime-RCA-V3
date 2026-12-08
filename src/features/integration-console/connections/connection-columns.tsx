import type { ConnectionView } from '@/api/v2/types/integrations';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { sourceTypeText } from '../model/source-types';
import { ConnectionNameLink, ConnectionStateBadge, EndpointText, FeedValue, NameWithEndpoint, SourceCell } from './connection-cells';

const credentialWordOf = (connection: ConnectionView) => (connection.hasSecret ? 'Stored' : 'Not stored');

/** Phone line 2: an MQTT summary names its protocol ("MQTT 5") already, so only other sources lead with their source (UI review 56.2). */
const sourceAndEndpoint = (connection: ConnectionView) => {
  const endpoint = <EndpointText key="endpoint" connection={connection} />;
  return connection.sourceType === 'mqtt' ? [endpoint] : [sourceTypeText(connection.sourceType), endpoint];
};

const wideColumns: DataTableColumn<ConnectionView>[] = [
  { id: 'name', header: 'Name', cell: (connection) => <NameWithEndpoint connection={connection} /> },
  { id: 'type', header: 'Source', nowrap: true, cell: (connection) => <SourceCell connection={connection} /> },
  { id: 'feed', header: 'Feed', nowrap: true, cell: (connection) => <FeedValue connection={connection} /> },
  { id: 'state', header: 'State', nowrap: true, cell: (connection) => <ConnectionStateBadge active={connection.isActive} /> },
  { id: 'config', header: 'Settings version', align: 'right', nowrap: true, cell: (connection) => String(connection.configVersion) },
  { id: 'secret', header: 'Credential', nowrap: true, cell: credentialWordOf },
];

/** One stacked phone row: name and state · where it points (with its source) and the feed · settings version and credential. */
const stackedColumn: DataTableColumn<ConnectionView> = {
  id: 'connection',
  header: 'Name',
  cell: (connection) => (
    <StackedCell
      lines={[
        { parts: [<ConnectionNameLink key="name" connection={connection} />], badge: <ConnectionStateBadge active={connection.isActive} />, tone: 'strong' },
        { parts: sourceAndEndpoint(connection), badge: <FeedValue connection={connection} />, tone: 'muted' },
        { parts: [`Settings version ${connection.configVersion}`, `Credential ${credentialWordOf(connection).toLowerCase()}`], tone: 'muted', keepWhole: true },
      ]}
    />
  ),
};

/**
 * The connection list's columns (page 56 rulings 10, 12 and 22): Name · Source · Feed · State · Settings version ·
 * Credential from 640 px; one stacked column below, every fact kept.
 */
export function connectionColumns(wide: boolean): DataTableColumn<ConnectionView>[] {
  return wide ? wideColumns : [stackedColumn];
}
