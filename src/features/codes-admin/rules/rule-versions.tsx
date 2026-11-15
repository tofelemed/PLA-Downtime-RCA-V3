import type { ReactNode } from 'react';
import { useRuleVersions } from '@/api/v2/queries/rules';
import type { RulesSchemaView, RuleVersionView, RuleView } from '@/api/v2/types/rules';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataTable, StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { InForceBadge } from '@/features/ux-kit/in-force-badge';
import { useUserNames } from '@/features/ux-kit/labels/use-user-names';
import { Section } from '@/features/ux-kit/page-layout';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { usePlantDates } from '../hooks/use-plant-dates';
import { useRuleValueText } from '../hooks/use-rule-value-text';
import { diffDefinitions, type ValueText } from '../model/rule-describe';
import { ruleVersionsHelp } from '../model/rules-help';
import { RuleRollbackAction } from './rule-rollback-action';

export interface RuleVersionsProps {
  rule: RuleView;
  schema: RulesSchemaView;
}

type Column = DataTableColumn<RuleVersionView>;

const MARK = { added: '+', removed: '−', same: ' ' } as const;
const TONE = { added: 'text-success', removed: 'text-destructive line-through', same: 'text-muted-foreground' } as const;

function DefinitionDiff({ rows, index, schema, valueText }: { rows: readonly RuleVersionView[]; index: number; schema: RulesSchemaView; valueText: ValueText }) {
  return (
    <pre className="whitespace-pre-wrap font-sans text-xs" data-testid="rule-diff">
      {diffDefinitions(rows[index + 1]?.definition ?? null, rows[index].definition, schema, valueText).map((line) => (
        <span key={`${line.change}:${line.text}`} className={`block ${TONE[line.change]}`} data-change={line.change}>
          {MARK[line.change]} {line.text}
        </span>
      ))}
    </pre>
  );
}

const versionCell = (entry: RuleVersionView): ReactNode => (
  <span data-testid="rule-version" data-version={entry.version} data-current={entry.current} data-origin={entry.origin}>
    Version {entry.version}
    {entry.origin === 'rollback' && entry.restoredVersion !== null ? ` (restores ${entry.restoredVersion})` : ''}
  </span>
);

interface Cells {
  from: (entry: RuleVersionView) => string;
  who: (entry: RuleVersionView) => string;
  reason: (entry: RuleVersionView) => ReactNode;
  diff: (entry: RuleVersionView) => ReactNode;
  /** "Restore…" for rule approvers on an earlier version of a rule that is not retired; null when there is none */
  action: ((entry: RuleVersionView) => ReactNode) | null;
}

/** The state only (UI review 50.6): the server's "In force", or "Earlier version". */
const statusCell = (entry: RuleVersionView): ReactNode => (entry.current ? <InForceBadge /> : 'Earlier version');

function stackedColumns(cells: Cells): Column[] {
  const cell = (entry: RuleVersionView) => (
    <StackedCell
      lines={[
        { parts: entry.current ? [versionCell(entry)] : [versionCell(entry), 'Earlier version'], tone: 'strong', badge: entry.current ? <InForceBadge /> : undefined },
        { parts: [`In force from ${cells.from(entry)}`, cells.who(entry)], tone: 'muted' },
        { parts: [cells.reason(entry)] },
        { parts: [cells.diff(entry)] },
      ]}
      action={cells.action?.(entry) ?? undefined}
    />
  );
  return [{ id: 'version', header: 'Version', cell }];
}

/**
 * Version · In force from · Drafted by · Activated by · Reason · Definition · Status, then an unheaded actions column for
 * rule approvers (UI review 50.6); stacked below 640 px.
 */
function columnsOf(cells: Cells, wide: boolean): Column[] {
  if (!wide) return stackedColumns(cells);
  const action = cells.action;
  return [
    { id: 'version', header: 'Version', nowrap: true, cell: versionCell },
    { id: 'from', header: 'In force from', nowrap: true, cell: cells.from },
    { id: 'who', header: 'Drafted by · Activated by', cell: cells.who },
    { id: 'reason', header: 'Reason', cell: cells.reason },
    { id: 'changes', header: 'Definition', cell: cells.diff },
    { id: 'status', header: 'Status', nowrap: true, cell: statusCell },
    ...(action ? [{ id: 'actions', header: '', headerLabel: 'Actions', align: 'right' as const, cell: action }] : []),
  ];
}

/**
 * Approved versions newest first, 20 per page, each diffed against the one before, with who drafted and who activated
 * it and why (page 50 Asks 50.2, 50.3; X-4); restore adds a version. The "In force" mark is the server's.
 */
export function RuleVersions({ rule, schema }: RuleVersionsProps) {
  const { canApproveRules } = useCapabilities();
  const versions = useRuleVersions(rule.id);
  const dates = usePlantDates();
  const valueText = useRuleValueText(schema);
  const wide = useMediaQuery('(min-width: 640px)', true);
  const rows = versions.data ?? [];
  const users = useUserNames(rows.flatMap((entry) => [entry.authoredBy, entry.approvedBy]));
  const name = (id: string | null) => (id ? users.nameOf(id) : 'Not recorded');
  const cells: Cells = {
    from: (entry) => dates.shortDateTime(entry.effectiveFrom),
    who: (entry) => `${name(entry.authoredBy)} · ${name(entry.approvedBy)}`,
    reason: (entry) => entry.reason ?? <span className="text-muted-foreground">Not stated</span>,
    diff: (entry) => <DefinitionDiff rows={rows} index={rows.findIndex((row) => row.version === entry.version)} schema={schema} valueText={valueText} />,
    action: rule.state !== 'retired' && canApproveRules ? (entry) => (entry.current ? null : <RuleRollbackAction rule={rule} version={entry.version} />) : null,
  };
  return (
    <Section framed title="Version history" help={ruleVersionsHelp()} attributes={{ 'data-testid': 'rule-versions' }}>
      <DataTable
        caption={`Versions of ${rule.name}`}
        columns={columnsOf(cells, wide)}
        rows={rows}
        getRowKey={(entry) => String(entry.version)}
        status={{ isLoading: versions.isLoading, isError: versions.isError, error: versions.error, onRetry: () => void versions.refetch() }}
        empty={{ title: 'No approved version yet', text: 'A version appears when a draft is activated.' }}
      />
    </Section>
  );
}
