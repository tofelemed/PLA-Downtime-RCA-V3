import { DataTable, StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { effectiveFromText } from '@/features/ux-kit/format/built-in-default';
import { useUserNames } from '@/features/ux-kit/labels';
import { Section } from '@/features/ux-kit/page-layout';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { PolicyRuleCards } from './policy-rule-cards';
import { useRcaPolicyVersions, type RcaPolicyVersion } from './rca-policy-api';
import { AUTO_LABELS, versionHeadText } from './rca-policy-text';
import { VERSION_PARAM } from './rca-policy-views';
import { usePolicyFormat, type PolicyDisplay } from './use-policy-format';

interface HistoryContext {
  format: PolicyDisplay;
  nameOf: (id: string | null | undefined) => string;
}

/** A draft or a rejected version is listed too (C02): it was never in force and nobody set it yet. */
const PENDING: Readonly<Record<RcaPolicyVersion['state'], string | null>> = { proposed: 'Awaiting approval', rejected: 'Rejected', approved: null };
const setByOf = (row: RcaPolicyVersion, ctx: HistoryContext) => PENDING[row.state] ?? (row.approvedBy ? ctx.nameOf(row.approvedBy) : 'Default');
const whyOf = (row: RcaPolicyVersion) => (row.approvedBy || row.state !== 'approved' ? row.notes?.trim() || 'Not stated' : 'Built-in default');
const untilOf = (row: RcaPolicyVersion, at: (iso: string) => string) => PENDING[row.state] ?? (row.effectiveTo ? at(row.effectiveTo) : 'In force');

/**
 * Version · From · Until · Set by · Why · When it fires (owner 14 Dec 2026: one value per cell; the triggers of a version
 * are in its cards, opened from the row).
 */
function wideColumns(ctx: HistoryContext): DataTableColumn<RcaPolicyVersion>[] {
  const { at } = ctx.format;
  return [
    { id: 'version', header: 'Version', align: 'right', cell: (row) => String(row.version) }, // an identifier: stays Latin
    { id: 'from', header: 'From', nowrap: true, cell: (row) => effectiveFromText(row.effectiveFrom, at) },
    { id: 'to', header: 'Until', nowrap: true, cell: (row) => untilOf(row, at) },
    { id: 'by', header: 'Set by', cell: (row) => setByOf(row, ctx) },
    { id: 'notes', header: 'Why', cell: (row) => whyOf(row) },
    { id: 'auto', header: 'When it fires', cell: (row) => AUTO_LABELS[row.autoCreate] },
  ];
}

/** Below 640 px a version stacks: when it applied, then who set it and why. */
function stackedColumns(ctx: HistoryContext): DataTableColumn<RcaPolicyVersion>[] {
  const cell = (row: RcaPolicyVersion) => {
    const who = row.approvedBy || row.state !== 'approved' ? [setByOf(row, ctx), `Why: ${whyOf(row)}`] : [setByOf(row, ctx)];
    return <StackedCell lines={[{ parts: [versionHeadText(row, ctx.format.at)] }, { parts: [...who, AUTO_LABELS[row.autoCreate]], tone: 'muted' }]} />;
  };
  return [{ id: 'version', header: 'Version', cell }];
}

/** Ask 3: the version opened from a row, in full, under the table, in the In force cards (no Propose). */
function OpenedVersion({ policy }: { policy: RcaPolicyVersion }) {
  const { at } = usePolicyFormat();
  return (
    <section aria-label={versionHeadText(policy, at)} className="space-y-2" data-testid="rca-policy-opened">
      <h2 className="text-[15px] font-bold text-heading">{versionHeadText(policy, at)}</h2>
      <PolicyRuleCards policy={policy} />
    </section>
  );
}

/**
 * Version history (owner 14 Dec 2026): the scope's versions newest first, 20 per page; a row opens its version in full
 * under the table (`&version=<n>`, kept with the scope in the URL).
 */
export function HistoryView({ unitId }: { unitId: string | null }) {
  const [params, setParams] = useLatestSearchParams();
  const versions = useRcaPolicyVersions(unitId);
  const users = useUserNames(versions.rows.map((row) => row.approvedBy));
  const format = usePolicyFormat();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const ctx: HistoryContext = { format, nameOf: users.nameOf };
  const open = (row: RcaPolicyVersion) => {
    const next = new URLSearchParams(params);
    next.set(VERSION_PARAM, String(row.version));
    setParams(next);
  };
  const opened = versions.rows.find((row) => String(row.version) === params.get(VERSION_PARAM));
  return (
    <div className="space-y-4">
      <Section framed title="Versions" attributes={{ 'data-testid': 'rca-policy-history' }}>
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
    </div>
  );
}
