import type { ReactNode } from 'react';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { CardHelp, type CardHelpContent } from '@/features/ux-kit/card-help';
import { DataTable, StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { Section } from '@/features/ux-kit/page-layout';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { PolicyFactList } from './policy-fact-list';
import type { RcaPolicyVersion } from './rca-policy-api';
import { effectivenessRule, methodsRule, triggersRule } from './rca-policy-card-rules';
import type { PolicyStepKey } from './rca-policy-steps';
import { triggerRows } from './rca-policy-text';
import { effectivenessFacts, fiveWhyFacts, fmeaFacts, methodRows, priorityRows, rootCauseEvidenceFacts, type MethodRow, type PolicyFact, type PriorityRow } from './rule-rows';
import { usePolicyFormat } from './use-policy-format';

const WIDE = '(min-width: 640px)';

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
    cell: (row) => <StackedCell lines={[{ parts: [row.priority] }, { parts: [`severity from ${row.severity}`, `occurrence from ${row.occurrence}`, `detection from ${row.detection}`], tone: 'muted' }]} />,
  },
];

const METHOD_COLUMNS: DataTableColumn<MethodRow>[] = [
  { id: 'class', header: 'Class', cell: (row) => row.label },
  { id: 'methods', header: 'Methods needed', cell: (row) => row.methods },
  { id: 'team', header: 'Minimum team', align: 'right', cell: (row) => row.team },
];

const METHOD_STACKED: DataTableColumn<MethodRow>[] = [
  { id: 'class', header: 'Class', cell: (row) => <StackedCell lines={[{ parts: [`${row.label} · minimum team ${row.team}`] }, { parts: [row.methods] }]} /> },
];

/** What a card's Propose button is for each step; none on a version read from the history or the review. */
export type ProposeOf = (step: PolicyStepKey, card: string) => ReactNode;

interface RuleCardProps {
  title: string;
  /** the formula or hard rule behind the card's "?" */
  help?: CardHelpContent;
  propose?: ReactNode;
  testId: string;
  children: ReactNode;
}

/** A rule card: the title on the left; "?" and the card's Propose at the right end of the head. */
function RuleCard({ title, help, propose, testId, children }: RuleCardProps) {
  const actions = help || propose ? (
    <>
      {help && <CardHelp cardTitle={title} content={help} />}
      {propose}
    </>
  ) : undefined;
  return (
    <Section framed title={title} actions={actions} className="h-full" attributes={{ 'data-testid': testId }}>
      {children}
    </Section>
  );
}

const factRows = (facts: readonly PolicyFact[]) => facts.map((fact) => ({ key: fact.label, ...fact }));

/** The Triggers card: one rule per row, named as its recommendation is named, "Off" muted; the money row for money roles only. */
function TriggersCard({ policy, proposeOf }: { policy: RcaPolicyVersion; proposeOf?: ProposeOf }) {
  const { canViewMoney } = useCapabilities();
  const format = usePolicyFormat();
  const rows = triggerRows(policy, format, { money: canViewMoney }).map((row) => ({ key: row.key, label: row.label, value: row.value, off: row.off }));
  return (
    <RuleCard title="Triggers" help={triggersRule(policy, { money: canViewMoney, digits: format.digits })} propose={proposeOf?.('triggers', 'Triggers')} testId="rca-policy-triggers">
      <PolicyFactList rows={rows} />
    </RuleCard>
  );
}

/** FMEA: method and limits, then the priority rules as stored (Ask 2). */
function FmeaCard({ policy, proposeOf }: { policy: RcaPolicyVersion; proposeOf?: ProposeOf }) {
  const { digits } = usePolicyFormat();
  const wide = useMediaQuery(WIDE, true);
  const priorities = priorityRows(policy, digits);
  return (
    <RuleCard title="FMEA" propose={proposeOf?.('analysis', 'FMEA')} testId="rca-policy-fmea">
      <PolicyFactList rows={factRows(fmeaFacts(policy, digits))} />
      {priorities.length > 0 && <DataTable caption="FMEA priority rules" columns={wide ? PRIORITY_COLUMNS : PRIORITY_STACKED} rows={priorities} getRowKey={(row) => row.key} pager="none" density="compact" />}
    </RuleCard>
  );
}

/** Methods by consequence class: Class · Methods needed · Minimum team, stacked on a phone (ruling 7); the D12 evidence rule under it. */
function MethodsCard({ policy, proposeOf }: { policy: RcaPolicyVersion; proposeOf?: ProposeOf }) {
  const { digits } = usePolicyFormat();
  const wide = useMediaQuery(WIDE, true);
  return (
    <RuleCard title="Methods per consequence class" help={methodsRule()} propose={proposeOf?.('methods', 'Methods per consequence class')} testId="rca-policy-methods-card">
      <DataTable caption="Methods by consequence class" columns={wide ? METHOD_COLUMNS : METHOD_STACKED} rows={methodRows(policy, digits)} getRowKey={(row) => row.cls} pager="none" density="compact" />
      <div className="mt-3">
        <PolicyFactList testId="rca-policy-root-cause-evidence" rows={factRows(rootCauseEvidenceFacts(policy))} />
      </div>
    </RuleCard>
  );
}

/**
 * A version's rules as cards (owner 14 Dec 2026): Triggers; Effectiveness and 5-Why side by side; FMEA with its priority
 * table; the methods table. Each card's facts are label + value rows; `proposeOf` puts its Propose at the head's end.
 */
export function PolicyRuleCards({ policy, proposeOf }: { policy: RcaPolicyVersion; proposeOf?: ProposeOf }) {
  const { digits } = usePolicyFormat();
  return (
    <div className="space-y-4">
      <TriggersCard policy={policy} proposeOf={proposeOf} />
      <div className="grid items-stretch gap-4 lg:grid-cols-2">
        <RuleCard title="Effectiveness" help={effectivenessRule()} propose={proposeOf?.('effectiveness', 'Effectiveness')} testId="rca-policy-effectiveness-card">
          <PolicyFactList rows={factRows(effectivenessFacts(policy, digits))} />
        </RuleCard>
        <RuleCard title="5-Why" propose={proposeOf?.('analysis', '5-Why')} testId="rca-policy-five-why">
          <PolicyFactList rows={factRows(fiveWhyFacts(policy, digits))} />
        </RuleCard>
      </div>
      <FmeaCard policy={policy} proposeOf={proposeOf} />
      <MethodsCard policy={policy} proposeOf={proposeOf} />
    </div>
  );
}
