import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataTable, StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { effectiveFromText } from '@/features/ux-kit/format/built-in-default';
import { useUserNames } from '@/features/ux-kit/labels';
import { Section } from '@/features/ux-kit/page-layout';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { useRcaPolicyVersions, type RcaPolicyVersion } from './rca-policy-api';
import { historyHelp } from './rca-policy-help';
import { PolicyReadout } from './rca-policy-in-force';
import { AUTO_LABELS, HISTORY_TRIGGER_KEYS, triggerRows, versionHeadText } from './rca-policy-text';
import { VERSION_PARAM } from './rca-policy-views';
import { usePolicyFormat, type PolicyDisplay } from './use-policy-format';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';

interface HistoryContext {
  format: PolicyDisplay;
  money: boolean;
  nameOf: (id: string | null | undefined) => string;
}

/** One line per trigger in the In force names, short values, the money line for money roles only (rulings 6, 16). */
function triggerLines(row: RcaPolicyVersion, { format, money }: HistoryContext): string[] {
  return triggerRows(row, format, { money })
    .filter((trigger) => HISTORY_TRIGGER_KEYS.includes(trigger.key))
    .map((trigger) => `${trigger.label}: ${trigger.short}`);
}

/** A draft or a rejected version is listed too (C02): it was never in force and nobody set it yet. */
const PENDING: Readonly<Record<RcaPolicyVersion['state'], string | null>> = { proposed: 'Awaiting approval', rejected: 'Rejected', approved: null };
const setByOf = (row: RcaPolicyVersion, ctx: HistoryContext) => PENDING[row.state] ?? (row.approvedBy ? ctx.nameOf(row.approvedBy) : 'Default');
const whyOf = (row: RcaPolicyVersion) => (row.approvedBy || row.state !== 'approved' ? row.notes?.trim() || 'Not stated' : 'Built-in default');
const untilOf = (row: RcaPolicyVersion, at: (iso: string) => string) => PENDING[row.state] ?? (row.effectiveTo ? at(row.effectiveTo) : 'In force');

function Lines({ lines }: { lines: readonly string[] }) {
  return (
    <>
      {lines.map((line) => (
        <span key={line} className="block">
          {line}
        </span>
      ))}
    </>
  );
}

/** The columns stay (ruling 16): Version · Triggers · When it fires · From · Until · Set by · Why. */
function wideColumns(ctx: HistoryContext): DataTableColumn<RcaPolicyVersion>[] {
  const { at } = ctx.format;
  return [
    { id: 'version', header: 'Version', align: 'right', cell: (row) => String(row.version) }, // an identifier: stays Latin
    { id: 'triggers', header: 'Triggers', cell: (row) => <Lines lines={triggerLines(row, ctx)} /> },
    { id: 'auto', header: 'When it fires', cell: (row) => AUTO_LABELS[row.autoCreate] },
    { id: 'from', header: 'From', nowrap: true, cell: (row) => effectiveFromText(row.effectiveFrom, at) },
    { id: 'to', header: 'Until', nowrap: true, cell: (row) => untilOf(row, at) },
    { id: 'by', header: 'Set by', cell: (row) => setByOf(row, ctx) },
    { id: 'notes', header: 'Why', cell: (row) => whyOf(row) },
  ];
}

/** Below 640 px a version stacks: when it applied, who set it and why, then its trigger lines (ruling 16). */
function stackedColumns(ctx: HistoryContext): DataTableColumn<RcaPolicyVersion>[] {
  const cell = (row: RcaPolicyVersion) => {
    const who = row.approvedBy || row.state !== 'approved' ? [setByOf(row, ctx), `Why: ${whyOf(row)}`] : [setByOf(row, ctx)];
    const lines = [
      { parts: [versionHeadText(row, ctx.format.at)], tone: 'strong' as const },
      { parts: [...who, AUTO_LABELS[row.autoCreate]], tone: 'muted' as const },
      ...triggerLines(row, ctx).map((line) => ({ parts: [line] })),
    ];
    return <StackedCell lines={lines} />;
  };
  return [{ id: 'version', header: 'Version', cell }];
}

/** Ask 3: the version opened from a row, in full, under the table. */
function OpenedVersion({ policy }: { policy: RcaPolicyVersion }) {
  const { at } = usePolicyFormat();
  return (
    <Section framed title={versionHeadText(policy, at)}>
      <PolicyReadout policy={policy} />
    </Section>
  );
}

/**
 * Version history (ruling 16, Ask 3): one titleless card — the view names it — with the versions newest first, 20 per
 * page; a row opens its version in full under the table (`&version=<n>`, kept with the scope in the URL).
 */
export function HistoryView({ unitId }: { unitId: string | null }) {
  const [params, setParams] = useLatestSearchParams();
  const versions = useRcaPolicyVersions(unitId);
  const users = useUserNames(versions.rows.map((row) => row.approvedBy));
  const { canViewMoney } = useCapabilities();
  const format = usePolicyFormat();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const ctx: HistoryContext = { format, money: canViewMoney, nameOf: users.nameOf };
  const open = (row: RcaPolicyVersion) => {
    const next = new URLSearchParams(params);
    next.set(VERSION_PARAM, String(row.version));
    setParams(next);
  };
  const opened = versions.rows.find((row) => String(row.version) === params.get(VERSION_PARAM));
  return (
    <>
      <Section framed titleHidden title="Version history" help={historyHelp()}>
        <DataTable
          caption="RCA trigger policy versions"
          columns={wide ? wideColumns(ctx) : stackedColumns(ctx)}
          rows={versions.rows}
          getRowKey={(row) => row.id}
          pager={versions.pager}
          status={versions.status}
          onRowClick={open}
          rowLabel={(row) => `Open version ${row.version}`}
        />
      </Section>
      {opened && <OpenedVersion policy={opened} />}
    </>
  );
}
