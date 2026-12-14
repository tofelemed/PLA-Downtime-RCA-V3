import { useId } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useConnectionsPage } from '@/api/v2/queries/integration-connections';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { Button } from '@/features/ux-kit/controls/button';
import { DataTable } from '@/features/ux-kit/data-table';
import { sharedValueOf } from '@/features/ux-kit/data-table/constant-column';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { Section } from '@/features/ux-kit/page-layout';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { CardSwitch } from '../components/card-switch';
import { useUrlParam } from '../hooks/use-url-param';
import { typeTextOf } from '../model/endpoint-parts';
import { CONNECTION_WRITE_REFUSAL } from '../model/role-words';
import { connectionPath, NEW_CONNECTION_PATH } from '../paths';
import { connectionColumns } from './connection-columns';

const INACTIVE = ['no', 'yes'] as const;

const ACTIVE_EMPTY = { title: 'No active connections', text: 'No active connections' };
const ALL_EMPTY = { title: 'No connections yet', text: 'No connections yet' };

/** "New connection" at the right end of the card head (owner 14 Dec 2026); closed with the SuperAdmin rule on hover for other roles. */
function NewConnection() {
  const { canWriteIntegration } = useCapabilities();
  const reasonId = useId();
  if (!canWriteIntegration) {
    return (
      <>
        <Button size="sm" disabled aria-describedby={reasonId} data-testid="new-connection">
          New connection
        </Button>
        <DisabledReason id={reasonId} reason={CONNECTION_WRITE_REFUSAL} />
      </>
    );
  }
  return (
    <Button asChild size="sm">
      <Link to={NEW_CONNECTION_PATH} data-testid="new-connection">
        New connection
      </Link>
    </Button>
  );
}

/**
 * The Connections tab (owner 14 Dec 2026): one framed card, "Show inactive" on the left of its head and "New connection"
 * at its right end; `GET /connections` (secrets redacted, each OT row with its feed status) in keyset pages of 20; the
 * whole row opens the connection's page.
 */
export function ConnectionsList() {
  const navigate = useNavigate();
  const [inactive, setInactive] = useUrlParam('inactive', INACTIVE, 'no');
  const wide = useMediaQuery('(min-width: 640px)', true);
  const list = useConnectionsPage(inactive === 'yes');
  const typesDiffer = list.rows.length > 0 && sharedValueOf(list.rows, typeTextOf) === undefined;
  const filters = <CardSwitch id="include-inactive" label="Show inactive" checked={inactive === 'yes'} onChange={(on) => setInactive(on ? 'yes' : 'no')} />;
  return (
    <Section framed titleHidden title="Connections" filters={filters} actions={<NewConnection />} attributes={{ 'data-testid': 'connections-list' }}>
      <DataTable
        caption="Connections"
        columns={connectionColumns(wide, typesDiffer)}
        rows={list.rows}
        getRowKey={(connection) => connection.id}
        pager={list.pager}
        status={list.status}
        empty={inactive === 'yes' ? ALL_EMPTY : ACTIVE_EMPTY}
        onRowClick={(connection) => navigate(connectionPath(connection.id))}
        rowLabel={(connection) => `Open connection ${connection.displayName}`}
      />
    </Section>
  );
}
