import { useNavigate } from 'react-router-dom';
import { useCodeRoots } from '@/api/v2/queries/codes-admin';
import type { CodeDetailView, CodeLibraryPath } from '@/api/v2/types/codes-admin';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataTable, StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { codeLibraryEmpty, LIBRARIES } from '../model/code-fields';
import { CodeStatusBadge } from './code-status-badge';

export interface CodeFlatTableProps {
  library: CodeLibraryPath;
  includeRetired: boolean;
}

interface ColumnInput {
  library: CodeLibraryPath;
  /** the cost per hour is money: left out without the money capability (QA re-test) */
  money: boolean;
  /** Status only with "Show retired" (a column constant across rows goes, ruling 10) */
  withStatus: boolean;
  cost: (code: CodeDetailView) => string;
}

type Column = DataTableColumn<CodeDetailView>;

const NOT_SET = 'Not set';

function wideColumns({ library, money, withStatus, cost }: ColumnInput): Column[] {
  const fields = LIBRARIES[library].fields;
  return [
    { id: 'code', header: 'Code', nowrap: true, cell: (code) => <span className="font-mono" data-testid="code-row" data-code={code.code}>{code.code}</span> },
    { id: 'name', header: 'Name', cell: (code) => code.name },
    ...(fields.includes('category') ? [{ id: 'category', header: 'Category', cell: (code: CodeDetailView) => code.category || NOT_SET }] : []),
    ...(fields.includes('costPerHour') && money ? [{ id: 'cost', header: 'Cost per hour', align: 'right' as const, nowrap: true, cell: cost }] : []),
    ...(withStatus ? [{ id: 'status', header: 'Status', cell: (code: CodeDetailView) => <CodeStatusBadge active={code.active} /> }] : []),
  ];
}

/** Below 640 px one stacked column (ruling 33): code and name, then category and cost, with the status badge. */
function stackedColumns({ library, money, withStatus, cost }: ColumnInput): Column[] {
  const fields = LIBRARIES[library].fields;
  const facts = (code: CodeDetailView) => [
    ...(fields.includes('category') ? [code.category || 'No category'] : []),
    ...(fields.includes('costPerHour') && money ? [`${cost(code)} per hour`] : []),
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

/** A library without hierarchy (impact, OEE codes) as a table, 20 codes per page, sorted by code. */
export function CodeFlatTable({ library, includeRetired }: CodeFlatTableProps) {
  const navigate = useNavigate();
  const { canViewMoney, canWriteCodes } = useCapabilities();
  const { number } = useNumberFormat();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const codes = useCodeRoots(library, false, includeRetired);
  const input: ColumnInput = { library, money: canViewMoney, withStatus: includeRetired, cost: (code) => (code.costPerHour ? number(Number(code.costPerHour), 2) : NOT_SET) };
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
      rowLabel={(code) => `${code.code} ${code.name}`}
    />
  );
}
