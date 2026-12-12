import { useCodeAliases, useDeleteCodeAlias } from '@/api/v2/queries/gateway';
import type { CodeAliasView } from '@/api/v2/types/gateway';
import { Button } from '@/features/ux-kit/controls/button';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { ConsoleRefusal } from '../../components/console-refusal';
import { IntegrationCard } from '../../components/integration-card';
import { CODE_FIELD_LABELS } from '../model/gateway-labels';
import { CodeAliasForm } from './code-alias-form';

const HELP = {
  eyebrow: 'Connection',
  title: 'About code aliases',
  sections: [
    {
      heading: 'When to add one',
      text: 'When the gateway sends a code the plant names differently (EXT1 for Extruder1), bind it here, then replay the quarantined items. Removing an alias changes only later messages; stored events keep their codes.',
    },
  ],
};

function columns(remove: ((alias: CodeAliasView) => void) | null): ReadonlyArray<DataTableColumn<CodeAliasView>> {
  const base: Array<DataTableColumn<CodeAliasView>> = [
    { id: 'field', header: 'Field', cell: (row) => CODE_FIELD_LABELS[row.field] },
    { id: 'source', header: 'Gateway code', cell: (row) => <code>{row.sourceCode}</code> },
    { id: 'target', header: 'Traverse Forge code', cell: (row) => <code>{row.targetCode}</code> },
  ];
  if (!remove) return base;
  const action: DataTableColumn<CodeAliasView> = {
    id: 'remove',
    header: '',
    headerLabel: 'Actions',
    align: 'right',
    cell: (row) => (
      <Button variant="ghost" size="sm" onClick={() => remove(row)} aria-label={`Remove ${CODE_FIELD_LABELS[row.field].toLowerCase()} alias ${row.sourceCode}`}>
        Remove
      </Button>
    ),
  };
  return [...base, action];
}

/** The Code aliases tab (P3 3.10, 06 §4.2): the plant codes for the codes this connection's gateway sends. */
export function CodeAliasesPanel({ connectionId }: { connectionId: string }) {
  const { canWriteIntegration } = useCapabilities();
  const aliases = useCodeAliases(connectionId);
  const remove = useDeleteCodeAlias(connectionId);
  const onRemove = canWriteIntegration ? (alias: CodeAliasView) => void remove.submit(alias.id).catch(() => null) : null;
  return (
    <IntegrationCard title="Code aliases" help={HELP} testId="gateway-code-aliases">
      {canWriteIntegration && <CodeAliasForm connectionId={connectionId} />}
      <ConsoleRefusal error={remove.error} />
      <DataTable
        caption="Code aliases of the connection"
        columns={columns(onRemove)}
        rows={aliases.data?.items ?? []}
        getRowKey={(row) => row.id}
        status={{ isLoading: aliases.isLoading, isError: aliases.isError, error: aliases.error, onRetry: () => void aliases.refetch() }}
        empty={{ text: 'No aliases: every code is looked up as the gateway sends it.' }}
      />
    </IntegrationCard>
  );
}
