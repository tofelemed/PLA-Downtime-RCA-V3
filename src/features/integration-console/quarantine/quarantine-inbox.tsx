import { useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import { useIngestionExceptionsPage, usePrefetchIngestionException } from '@/api/v2/queries/ingestion-exceptions';
import { useConnections } from '@/api/v2/queries/integration-connections';
import { Button } from '@/features/ux-kit/controls/button';
import { DataTable } from '@/features/ux-kit/data-table';
import { useShortForms } from '@/features/ux-kit/format/use-short-forms';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { ActionIcon } from '@/lib/icons';
import { IntegrationCard } from '../components/integration-card';
import { QUARANTINE_HELP } from '../console/console-help';
import { useQuarantineFilters } from '../hooks/use-quarantine-filters';
import { quarantineColumns } from './quarantine-columns';
import { QuarantineFilters } from './quarantine-filters';

export interface QuarantineInboxProps {
  timezone: string;
  /** pins the connection filter (a connection's own quarantine tab) */
  connectionId?: string;
}

/**
 * Quarantine (ING05; page 56 rulings 3, 9–12): the band with connection, problem and state, then the items newest first
 * with problem, connection, occurrences and last seen, in keyset pages of 20. A row opens the item's own page, where it
 * is resolved. Unmapped PI events and rejected MQTT messages wait here.
 */
export function QuarantineInbox({ timezone, connectionId }: QuarantineInboxProps) {
  const [filters, setFilters] = useQuarantineFilters(connectionId);
  const connections = useConnections(true);
  const list = useIngestionExceptionsPage(filters);
  const prefetch = usePrefetchIngestionException();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const { shortDateTime } = useShortForms(timezone);
  const location = useLocation();
  const from = `${location.pathname}${location.search}`;
  const names = connections.items;
  const columns = useMemo(() => {
    const nameOf = (id: string) => names.find((connection) => connection.id === id)?.displayName ?? 'Unknown connection';
    return quarantineColumns({ wide, from, nameOf, prefetch, shortDateTime });
  }, [wide, from, names, prefetch, shortDateTime]);
  const refresh = (
    <Button variant="outline" onClick={() => list.status.onRetry()} disabled={list.status.isRefreshing} data-testid="quarantine-refresh">
      <ActionIcon.refresh className="mr-1 h-4 w-4" aria-hidden="true" />
      Refresh
    </Button>
  );
  return (
    <>
      <QuarantineFilters filters={filters} connections={connections.items} fixedConnection={Boolean(connectionId)} onChange={setFilters} />
      <IntegrationCard title="Quarantined items" help={connectionId ? { ...QUARANTINE_HELP, eyebrow: 'Connection' } : QUARANTINE_HELP} actions={refresh} testId="quarantine-inbox">
        <DataTable
          caption="Quarantined items"
          columns={columns}
          rows={list.rows}
          getRowKey={(item) => item.id}
          pager={list.pager}
          status={list.status}
          empty={{ title: 'Nothing quarantined', text: 'Nothing is waiting for these filters.' }}
        />
      </IntegrationCard>
    </>
  );
}
