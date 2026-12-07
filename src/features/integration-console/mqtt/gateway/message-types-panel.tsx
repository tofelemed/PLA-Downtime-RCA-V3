import { useIntakeCapabilities } from '@/api/v2/queries/intake-capabilities';
import type { ConnectionView } from '@/api/v2/types/integrations';
import type { GatewayMessageTypeView } from '@/api/v2/types/gateway';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { IntegrationCard } from '../../components/integration-card';
import { gatewayFormFromConnection } from '../model/gateway-form';
import { messageTypeLabel } from '../model/gateway-labels';

const HELP = {
  eyebrow: 'Connection',
  title: 'About message types',
  sections: [
    {
      heading: 'Contract 1.0',
      text: 'The gateway publishes four message types under the topic prefix of this connection. Each is checked against its closed schema; a message that fails is quarantined with the reason.',
    },
  ],
};

/** `<prefix>/pla` with the connection's prefix in place (`<prefix>` stays when none is set yet). */
function topicOf(row: GatewayMessageTypeView, prefix: string): string {
  return prefix ? row.topic.replace('<prefix>', prefix) : row.topic;
}

function columns(prefix: string): ReadonlyArray<DataTableColumn<GatewayMessageTypeView>> {
  return [
    { id: 'type', header: 'Message type', cell: (row) => messageTypeLabel(row.messageType) },
    { id: 'topic', header: 'Topic', cell: (row) => <code className="break-all text-xs">{topicOf(row, prefix)}</code> },
    { id: 'retained', header: 'Retained', cell: (row) => (row.retained ? 'Yes' : 'No') },
    { id: 'schema', header: 'Schema', cell: (row) => <code className="break-all text-xs">{row.schemaId}</code> },
  ];
}

/** The Message types tab (P3 3.10): what the gateway of this connection publishes, where, and against which schema. */
export function MessageTypesPanel({ connection }: { connection: ConnectionView }) {
  const capabilities = useIntakeCapabilities();
  const prefix = gatewayFormFromConnection(connection).topicPrefix;
  const gateway = capabilities.data?.gateway;
  return (
    <IntegrationCard title="Message types" help={HELP} testId="gateway-message-types">
      {gateway && <p className="text-sm text-muted-foreground">Contract version {gateway.schemaVersion}</p>}
      <DataTable
        caption="Message types of the gateway"
        columns={columns(prefix)}
        rows={gateway?.messageTypes ?? []}
        getRowKey={(row) => row.messageType}
        pager="none"
        status={{ isLoading: capabilities.isLoading, isError: capabilities.isError, error: capabilities.error, onRetry: () => void capabilities.refetch() }}
        empty={{ text: 'No message types are offered.' }}
      />
    </IntegrationCard>
  );
}
