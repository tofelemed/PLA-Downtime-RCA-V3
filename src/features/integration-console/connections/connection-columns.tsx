import type { ConnectionView } from '@/api/v2/types/integrations';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { BrokerCell, ConnectionName, ConnectionStateBadge, FeedBadge, LastMessageAge, TopicsCell, TypeCell } from './connection-cells';

type Column = DataTableColumn<ConnectionView>;

const typeColumn = (): Column => ({ id: 'type', header: 'Type', nowrap: true, cell: (connection) => <TypeCell connection={connection} /> });

const wideColumns = (): Column[] => [
  { id: 'name', header: 'Name', cell: (connection) => <ConnectionName connection={connection} /> },
  { id: 'broker', header: 'Broker', cell: (connection) => <BrokerCell connection={connection} /> },
  { id: 'topics', header: 'Topic prefix', cell: (connection) => <TopicsCell connection={connection} /> },
  { id: 'feed', header: 'Feed', nowrap: true, cell: (connection) => <FeedBadge connection={connection} /> },
  { id: 'last', header: 'Last message', nowrap: true, cell: (connection) => <LastMessageAge connection={connection} /> },
  { id: 'state', header: 'State', nowrap: true, cell: (connection) => <ConnectionStateBadge active={connection.isActive} /> },
];

/** One stacked phone row: name and state · broker · feed and the age of the last message. */
const stackedColumn = (): Column => ({
  id: 'connection',
  header: 'Name',
  cell: (connection) => (
    <StackedCell
      lines={[
        { parts: [<ConnectionName key="name" connection={connection} />], badge: <ConnectionStateBadge active={connection.isActive} /> },
        { parts: [<BrokerCell key="broker" connection={connection} wrap />], tone: 'muted' },
        { parts: [<LastMessageAge key="age" connection={connection} named />], badge: <FeedBadge connection={connection} />, tone: 'muted' },
      ]}
    />
  ),
});

/**
 * The connection list's columns (owner 14 Dec 2026: one value per cell, only the important columns): Name · Broker ·
 * Topic prefix · Feed · Last message · State from 640 px, with Type after Name only while the rows differ in it (a stored
 * PI Web API row beside the OT connections); one stacked column below. Settings version and the password state are on
 * the connection's page.
 */
export function connectionColumns(wide: boolean, typesDiffer: boolean): Column[] {
  if (!wide) return [stackedColumn()];
  const [name, ...rest] = wideColumns();
  return typesDiffer ? [name, typeColumn(), ...rest] : [name, ...rest];
}
