import { useDeferredValue, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCodeList } from '@/api/v2/queries/codes-admin';
import type { CodeDetailView, CodeLibraryPath } from '@/api/v2/types/codes-admin';
import { DataTable, StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { codeNameLabel } from '@/features/ux-kit/format/code-name';
import { ancestorsLabel, searchCodes } from '../model/code-tree';
import { LIBRARIES } from '../model/code-fields';
import { CodeStatusBadge } from './code-status-badge';

export interface CodeSearchResultsProps {
  library: CodeLibraryPath;
  includeRetired: boolean;
  /** the debounced search text */
  text: string;
}

type Column = DataTableColumn<CodeDetailView>;

interface ColumnInput {
  library: CodeLibraryPath;
  under: (code: CodeDetailView) => string;
  /** Status only with "Show retired" (ruling 10) */
  withStatus: boolean;
}

function wideColumns({ library, under, withStatus }: ColumnInput): Column[] {
  return [
    { id: 'code', header: 'Code', nowrap: true, cell: (code) => <span className="font-mono" data-testid="code-match" data-code={code.code}>{code.code}</span> },
    { id: 'name', header: 'Name', cell: (code) => code.name },
    ...(LIBRARIES[library].hierarchical ? [{ id: 'under', header: 'Under', cell: under }] : []),
    ...(withStatus ? [{ id: 'status', header: 'Status', cell: (code: CodeDetailView) => <CodeStatusBadge active={code.active} /> }] : []),
  ];
}

/** Below 640 px one stacked column (ruling 33): code and name with the status, then where the code sits. */
function stackedColumns({ library, under, withStatus }: ColumnInput): Column[] {
  const cell = (code: CodeDetailView) => (
    <StackedCell
      attributes={{ 'data-testid': 'code-match', 'data-code': code.code }}
      lines={[
        { parts: [<span key="code" className="font-mono">{code.code}</span>, code.name], tone: 'strong', badge: withStatus ? <CodeStatusBadge active={code.active} /> : undefined },
        { parts: LIBRARIES[library].hierarchical ? [`Under ${under(code)}`] : [], tone: 'muted' },
      ]}
    />
  );
  return [{ id: 'code', header: 'Code', cell }];
}

/** Codes of the library whose code or name contains the text, at any depth, with where they sit. */
export function CodeSearchResults({ library, includeRetired, text }: CodeSearchResultsProps) {
  const navigate = useNavigate();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const lookup = useCodeList(library, { includeRetired });
  const needle = useDeferredValue(text);
  const matches = useMemo(() => searchCodes(lookup.items, needle), [lookup.items, needle]);
  const input: ColumnInput = { library, under: (code) => ancestorsLabel(lookup.items, code) || 'Top level', withStatus: includeRetired };
  return (
    <DataTable
      caption={`Codes matching “${needle}”`}
      columns={wide ? wideColumns(input) : stackedColumns(input)}
      rows={matches}
      getRowKey={(code) => code.id}
      status={{ isLoading: lookup.isLoading, isError: lookup.isError, error: lookup.error, onRetry: () => void lookup.refetch() }}
      empty={{ title: 'No matching codes', text: 'No code matches the search.' }}
      onRowClick={(code) => navigate(`/master-data/codes-rules/${library}/${code.id}`)}
      rowLabel={(code) => codeNameLabel(code)}
    />
  );
}
