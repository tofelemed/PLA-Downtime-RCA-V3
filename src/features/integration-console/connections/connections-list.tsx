import { Link } from 'react-router-dom';
import { useConnectionsPage } from '@/api/v2/queries/integration-connections';
import { Button } from '@/features/ux-kit/controls/button';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { Toggle as BandSwitch } from '@/features/tasks/components/tasks-filter-bar';
import { PageBand } from '@/features/ux-kit/band';
import { DataTable } from '@/features/ux-kit/data-table';
import { ReadOnlyHint } from '@/features/ux-kit/read-only-hint';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { ActionIcon } from '@/lib/icons';
import { EmptyNextStep } from '../components/empty-next-step';
import { IntegrationCard } from '../components/integration-card';
import { CONNECTIONS_HELP } from '../console/console-help';
import { useUrlParam } from '../hooks/use-url-param';
import { NEW_CONNECTION_PATH } from '../paths';
import { connectionColumns } from './connection-columns';

const INACTIVE = ['no', 'yes'] as const;

// with the report look the title is the centred message (`text`) and the next step its action
const ACTIVE_EMPTY = { title: 'No active connections', text: 'No active connections', action: <EmptyNextStep text="Turn on Show inactive, or create one with New connection." /> };
const ALL_EMPTY = { title: 'No connections yet', text: 'No connections yet', action: <EmptyNextStep text="Create one with New connection." /> };

/** "New connection", the Connections card's one primary (page 56 ruling 6); the read-only note for other roles. */
function NewConnection() {
  const { canWriteIntegration } = useCapabilities();
  if (!canWriteIntegration) return <ReadOnlyHint />;
  return (
    <Button asChild>
      <Link to={NEW_CONNECTION_PATH} data-testid="new-connection">
        <ActionIcon.add className="mr-1 h-4 w-4" aria-hidden="true" /> New connection
      </Link>
    </Button>
  );
}

/**
 * The Connections tab (page 56 rulings 3, 6, 12 and 22): a band with "Show inactive" (never folded), then `GET /connections` (secrets
 * redacted, each MQTT row with its feed status) in keyset pages of 20; a name opens the connection's page.
 */
export function ConnectionsList() {
  const [inactive, setInactive] = useUrlParam('inactive', INACTIVE, 'no');
  const wide = useMediaQuery('(min-width: 640px)', true);
  const list = useConnectionsPage(inactive === 'yes');
  return (
    <>
      {/* one switch: the band never folds (UI review 56.4, as on Source priority) */}
      <PageBand label="Connections scope" testId="connections-band">
        <BandSwitch id="include-inactive" label="Show inactive" checked={inactive === 'yes'} onChange={(on) => setInactive(on ? 'yes' : 'no')} />
      </PageBand>
      <IntegrationCard title="Connections" help={CONNECTIONS_HELP} actions={<NewConnection />} testId="connections-list">
        <DataTable
          caption="Connections"
          columns={connectionColumns(wide)}
          rows={list.rows}
          getRowKey={(connection) => connection.id}
          pager={list.pager}
          status={list.status}
          empty={inactive === 'yes' ? ALL_EMPTY : ACTIVE_EMPTY}
        />
      </IntegrationCard>
    </>
  );
}
