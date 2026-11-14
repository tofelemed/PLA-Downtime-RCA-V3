import type { ConnectionView } from '@/api/v2/types/integrations';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { endpointSummary } from '../model/endpoint-summary';
import { sourceTypeLabel } from '../model/source-types';
import { ConnectionNameLink, ConnectionStateBadge, FeedValue } from './connection-cells';

const credentialWordOf = (connection: ConnectionView) => (connection.hasSecret ? 'Stored' : 'Not stored');

const wideColumns: DataTableColumn<ConnectionView>[] = [
  { id: 'name', header: 'Name', cell: (connection) => <ConnectionNameLink connection={connection} /> },
  { id: 'type', header: 'Source', nowrap: true, cell: (connection) => sourceTypeLabel(connection.sourceType) },
  { id: 'feed', header: 'Feed', nowrap: true, cell: (connection) => <FeedValue connection={connection} /> },
  { id: 'state', header: 'State', nowrap: true, cell: (connection) => <ConnectionStateBadge active={connection.isActive} /> },
  { id: 'config', header: 'Settings version', align: 'right', nowrap: true, cell: (connection) => String(connection.configVersion) },
  { id: 'secret', header: 'Credential', nowrap: true, cell: credentialWordOf },
];

/** One stacked phone row: name and state · source, where it points and the feed · settings version and credential. */
const stackedColumn: DataTableColumn<ConnectionView> = {
  id: 'connection',
  header: 'Name',
  cell: (connection) => (
    <StackedCell
      lines={[
        { parts: [<ConnectionNameLink key="name" connection={connection} />], badge: <ConnectionStateBadge active={connection.isActive} />, tone: 'strong' },
        { parts: [sourceTypeLabel(connection.sourceType), <span key="endpoint" className="break-all">{endpointSummary(connection)}</span>], badge: <FeedValue connection={connection} />, tone: 'muted' },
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
