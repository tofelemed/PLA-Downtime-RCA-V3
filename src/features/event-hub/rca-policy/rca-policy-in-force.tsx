import { Fragment } from 'react';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataTable, StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { Section } from '@/features/ux-kit/page-layout';
import { ReadOnlyHint } from '@/features/ux-kit/read-only-hint';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { TONE_SURFACE_CLASS } from '@/features/ux-kit/status-tone';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { cn } from '@/lib/utils';
import type { RcaPolicyVersion } from './rca-policy-api';
import { rulesHelp, triggersHelp } from './rca-policy-help';
import { triggerRows, versionHeadText } from './rca-policy-text';
import { methodRows, priorityRows, ruleRows, type MethodRow, type PriorityRow } from './rule-rows';
import { usePolicyFormat } from './use-policy-format';

const WIDE = '(min-width: 640px)';

/** Label above value on a phone, two columns from 640 px (ruling 4, 18). */
const LIST_CLASS = 'grid grid-cols-1 text-sm sm:grid-cols-[15rem_minmax(0,1fr)]';
const TERM_CLASS = 'border-t pt-2 font-medium sm:py-2 sm:pe-4';
const VALUE_CLASS = 'min-w-0 pb-2 sm:border-t sm:py-2';

/** The Triggers card's rows: one rule each, its recommendation name, "Off" muted; the money row for money roles only. */
function TriggerList({ policy }: { policy: RcaPolicyVersion }) {
  const { canViewMoney } = useCapabilities();
  const format = usePolicyFormat();
  return (
    <dl className={LIST_CLASS}>
      {triggerRows(policy, format, { money: canViewMoney }).map((row) => (
        <Fragment key={row.key}>
          <dt className={TERM_CLASS}>{row.label}</dt>
          <dd className={VALUE_CLASS}>
            <span className={row.off ? 'text-muted-foreground' : undefined}>{row.value}</span>
            {row.sub && <span className="mt-0.5 block text-xs text-muted-foreground">{row.sub}</span>}
          </dd>
        </Fragment>
      ))}
    </dl>
  );
}

const PRIORITY_COLUMNS: DataTableColumn<PriorityRow>[] = [
  { id: 'priority', header: 'Priority', cell: (row) => row.priority },
  { id: 'severity', header: 'Severity from', align: 'right', cell: (row) => row.severity },
  { id: 'occurrence', header: 'Occurrence from', align: 'right', cell: (row) => row.occurrence },
  { id: 'detection', header: 'Detection from', align: 'right', cell: (row) => row.detection },
];

const PRIORITY_STACKED: DataTableColumn<PriorityRow>[] = [
  {
    id: 'rule',
    header: 'Priority rule',
    cell: (row) => <StackedCell lines={[{ parts: [row.priority], tone: 'strong' }, { parts: [`severity from ${row.severity}`, `occurrence from ${row.occurrence}`, `detection from ${row.detection}`], tone: 'muted' }]} />,
  },
];

/** Ask 2: the FMEA priority rules as stored, a table that stacks below 640 px. */
function PriorityTable({ policy }: { policy: RcaPolicyVersion }) {
  const { digits } = usePolicyFormat();
  const wide = useMediaQuery(WIDE, true);
  const rows = priorityRows(policy, digits);
  if (rows.length === 0) return null;
  return <DataTable caption="FMEA priority rules" columns={wide ? PRIORITY_COLUMNS : PRIORITY_STACKED} rows={rows} getRowKey={(row) => row.key} pager="none" density="compact" className="mt-2" />;
}

const METHOD_COLUMNS: DataTableColumn<MethodRow>[] = [
  { id: 'class', header: 'Class', cell: (row) => row.label },
  { id: 'methods', header: 'Methods needed', cell: (row) => row.methods },
  { id: 'team', header: 'Minimum team', align: 'right', cell: (row) => row.team },
];

const METHOD_STACKED: DataTableColumn<MethodRow>[] = [
  { id: 'class', header: 'Class', cell: (row) => <StackedCell lines={[{ parts: [`${row.label} · team ${row.team}`], tone: 'strong' }, { parts: [row.methods] }]} /> },
];

/** Methods by consequence class: Class · Methods needed · Minimum team, stacked on a phone (ruling 7). */
function MethodsTable({ policy }: { policy: RcaPolicyVersion }) {
  const { digits } = usePolicyFormat();
  const wide = useMediaQuery(WIDE, true);
  return <DataTable caption="Methods by consequence class" columns={wide ? METHOD_COLUMNS : METHOD_STACKED} rows={methodRows(policy, digits)} getRowKey={(row) => row.cls} pager="none" density="compact" />;
}

/** The Investigation rules card's rows (ruling 7); the FMEA row holds the priority table, the methods row its table. */
function RuleList({ policy }: { policy: RcaPolicyVersion }) {
  const { digits } = usePolicyFormat();
  return (
    <dl className={LIST_CLASS}>
      {ruleRows(policy, digits).map((row) => (
        <Fragment key={row.key}>
          <dt className={TERM_CLASS}>{row.label}</dt>
          <dd className={VALUE_CLASS}>
            {row.lines.map((line, index) => (
              <span key={line} className={cn('block', index > 0 && 'mt-1')}>
                {line}
              </span>
            ))}
            {row.key === 'fmea' && <PriorityTable policy={policy} />}
            {row.key === 'methods' && <MethodsTable policy={policy} />}
          </dd>
        </Fragment>
      ))}
    </dl>
  );
}

/** A whole version without card frames, for a version opened from the history (Ask 3). */
export function PolicyReadout({ policy }: { policy: RcaPolicyVersion }) {
  return (
    <div className="space-y-3">
      <TriggerList policy={policy} />
      <RuleList policy={policy} />
    </div>
  );
}

interface TriggersHeadProps {
  policy: RcaPolicyVersion;
  inherited: boolean;
  canWrite: boolean;
}

/** The Triggers card's head line: the version stated once, and for readers who changes it (rulings 4, 8, 9). */
function TriggersHead({ policy, inherited, canWrite }: TriggersHeadProps) {
  const { at } = usePolicyFormat();
  const head = inherited ? `Version ${policy.version} of the whole plant · this unit has no own version` : versionHeadText(policy, at);
  return (
    <>
      {head}
      {!canWrite && <span data-testid="rca-policy-read-only"> · Manager approvers change these settings.</span>}
    </>
  );
}

export interface InForceViewProps {
  policy: RcaPolicyVersion;
  /** a unit is chosen in the band */
  unitScoped: boolean;
  /** "Version 3 saved; it applies from now." right after a save (ruling 15) */
  status: string | null;
}

/** In force (rulings 4–9, 15, 19): the saved line, then the Triggers and Investigation rules cards, each with its help. */
export function InForceView({ policy, unitScoped, status }: InForceViewProps) {
  const { canManageRcaPolicies, canViewMoney, isReadOnly } = useCapabilities();
  const { digits } = usePolicyFormat();
  const inherited = unitScoped && policy.unitId === null;
  const aside = inherited || isReadOnly ? (
    <>
      {inherited && <StatusBadge tone="neutral">Plant-wide</StatusBadge>}
      <ReadOnlyHint />
    </>
  ) : undefined;
  return (
    <>
      {status && (
        <p role="status" className={cn('rounded-md border px-3 py-2 text-sm', TONE_SURFACE_CLASS.success)}>
          {status}
        </p>
      )}
      <Section framed title="Triggers" titleAside={aside} help={triggersHelp(policy, { money: canViewMoney, digits })} description={<TriggersHead policy={policy} inherited={inherited} canWrite={canManageRcaPolicies} />}>
        <TriggerList policy={policy} />
      </Section>
      <Section framed title="Investigation rules" help={rulesHelp()}>
        <RuleList policy={policy} />
      </Section>
    </>
  );
}
