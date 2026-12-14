import { useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useIngestionExceptionsPage, usePrefetchIngestionException } from '@/api/v2/queries/ingestion-exceptions';
import { useConnections } from '@/api/v2/queries/integration-connections';
import { Button } from '@/features/ux-kit/controls/button';
import { DataTable } from '@/features/ux-kit/data-table';
import { useShortForms } from '@/features/ux-kit/format/use-short-forms';
import { Section } from '@/features/ux-kit/page-layout';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { useQuarantineFilters } from '../hooks/use-quarantine-filters';
import { problemLabelOf } from '../model/exception-flow';
import { exceptionPath } from '../paths';
import { quarantineColumns } from './quarantine-columns';
import { QuarantineFilters } from './quarantine-filters';

export interface QuarantineInboxProps {
  timezone: string;
}

/**
 * Rejected messages (ING05; owner 14 Dec 2026): one framed card, connection, problem and state on the left of its head
 * and Refresh at its right end; the items newest first in keyset pages of 20. The whole row opens the message's own
 * page, where it is tried again or dismissed.
 */
export function QuarantineInbox({ timezone }: QuarantineInboxProps) {
  const navigate = useNavigate();
  const [filters, setFilters] = useQuarantineFilters();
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
    return quarantineColumns({ wide, nameOf, prefetch, shortDateTime });
  }, [wide, names, prefetch, shortDateTime]);
  const refresh = (
    <Button size="sm" variant="secondary" onClick={() => list.status.onRetry()} disabled={list.status.isRefreshing} data-testid="quarantine-refresh">
      Refresh
    </Button>
  );
  return (
    <Section
      framed
      titleHidden
      title="Rejected messages"
      filters={<QuarantineFilters filters={filters} connections={connections.items} onChange={setFilters} />}
      actions={refresh}
      attributes={{ 'data-testid': 'quarantine-inbox' }}
    >
      <DataTable
        caption="Rejected messages"
        columns={columns}
        rows={list.rows}
        getRowKey={(item) => item.id}
        pager={list.pager}
        status={list.status}
        empty={{ title: 'No rejected messages', text: 'Nothing is waiting for these filters.' }}
        onRowClick={(item) => navigate(exceptionPath(item.id), { state: { from } })}
        rowLabel={(item) => `Open rejected message ${problemLabelOf(item)}`}
      />
    </Section>
  );
}
