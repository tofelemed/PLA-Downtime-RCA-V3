import { useNavigate } from 'react-router-dom';
import { useCodeRoots } from '@/api/v2/queries/codes-admin';
import type { CodeDetailView, CodeLibraryPath } from '@/api/v2/types/codes-admin';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataTable, StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { codeNameLabel } from '@/features/ux-kit/format/code-name';
import { codeLibraryEmpty, LIBRARIES } from '../model/code-fields';
import { CodeStatusBadge } from './code-status-badge';

export interface CodeFlatTableProps {
  library: CodeLibraryPath;
  includeRetired: boolean;
}

interface ColumnInput {
  library: CodeLibraryPath;
  /** Status only with "Show retired" (a column constant across rows goes, ruling 10) */
  withStatus: boolean;
}

type Column = DataTableColumn<CodeDetailView>;

const NOT_SET = 'Not set';

function wideColumns({ library, withStatus }: ColumnInput): Column[] {
  const fields = LIBRARIES[library].fields;
  return [
    { id: 'code', header: 'Code', nowrap: true, cell: (code) => <span className="font-mono" data-testid="code-row" data-code={code.code}>{code.code}</span> },
    { id: 'name', header: 'Name', cell: (code) => code.name },
    ...(fields.includes('category') ? [{ id: 'category', header: 'Category', cell: (code: CodeDetailView) => code.category || NOT_SET }] : []),
    ...(withStatus ? [{ id: 'status', header: 'Status', cell: (code: CodeDetailView) => <CodeStatusBadge active={code.active} /> }] : []),
  ];
}

/** Below 640 px one stacked column (ruling 33): code and name, then category, with the status badge. */
function stackedColumns({ library, withStatus }: ColumnInput): Column[] {
  const fields = LIBRARIES[library].fields;
  const facts = (code: CodeDetailView) => [
    ...(fields.includes('category') ? [code.category || 'No category'] : []),
  ];
  const cell = (code: CodeDetailView) => (
    <StackedCell
      attributes={{ 'data-testid': 'code-row', 'data-code': code.code }}
      lines={[
        { parts: [<span key="code" className="font-mono">{code.code}</span>, code.name], tone: 'strong', badge: withStatus ? <CodeStatusBadge active={code.active} /> : undefined },
        { parts: facts(code), tone: 'muted' },
      ]}
    />
  );
  return [{ id: 'code', header: 'Code', cell }];
}

/** A library without hierarchy (cost codes) as a table, 20 codes per page, sorted by code. */
export function CodeFlatTable({ library, includeRetired }: CodeFlatTableProps) {
  const navigate = useNavigate();
  const { canWriteCodes } = useCapabilities();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const codes = useCodeRoots(library, false, includeRetired);
  const input: ColumnInput = { library, withStatus: includeRetired };
  return (
    <DataTable
      caption={LIBRARIES[library].label}
      columns={wide ? wideColumns(input) : stackedColumns(input)}
      rows={codes.rows}
      getRowKey={(code) => code.id}
      pager={codes.pager}
      status={codes.status}
      empty={codeLibraryEmpty(canWriteCodes)}
      onRowClick={(code) => navigate(`/master-data/codes-rules/${library}/${code.id}`)}
      rowLabel={(code) => codeNameLabel(code)}
    />
  );
}
