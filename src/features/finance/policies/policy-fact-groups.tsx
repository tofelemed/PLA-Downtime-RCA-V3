import { useCodeList } from '@/api/v2/queries/codes-admin';
import type { ValuationPolicyView } from '@/api/v2/types/valuation';
import { FactList, type Fact } from '@/features/settings/fact-list';
import { InlineError } from '@/features/ux-kit/errors/inline-error';
import { policyNoteText } from '@/features/ux-kit/format/built-in-default';
import { codeNameLabel } from '@/features/ux-kit/format/code-name';
import { DEFAULT_BASIS_LABELS, DEMAND_RULE_LABELS, labelOf, TIME_BASIS_RULE_LABELS } from '@/features/ux-kit/labels';
import { Section } from '@/features/ux-kit/page-layout';
import { SelfDecisionBadge } from '@/features/ux-kit/self-decision-badge';
import { PolicyPerson } from '../components/policy-person';
import { useFinanceDates } from '../hooks/use-finance-dates';
import { hiddenPolicySettings } from '../model/policy-settings';
import { currenciesLabel, validUntilOf } from '../model/policy-status';

const bodyText = (value: unknown): string | null => (typeof value === 'string' ? value : null);

/** Three cards side by side from 1024 px, the same height (bento); stacked below. */
const GRID_CLASS = 'grid items-stretch gap-4 lg:grid-cols-3';

/** One framed card of label/value rows. */
function FactCard({ title, facts }: { title: string; facts: readonly Fact[] }) {
  return (
    <Section framed title={title}>
      <FactList facts={facts} />
    </Section>
  );
}

/** Names of the cost codes counted as independent cost components (never their ids). */
function IndependentCodes({ ids }: { ids: readonly string[] }) {
  const impacts = useCodeList('impact-codes', { includeRetired: true });
  if (ids.length === 0) return <>None</>;
  if (impacts.isLoading) return <>Loading…</>;
  if (impacts.isError) return <InlineError title="Could not load the cost codes." error={impacts.error} onRetry={() => void impacts.refetch()} />;
  return <>{ids.map((id) => impacts.items.find((entry) => entry.id === id)).map((code) => (code ? codeNameLabel(code) : 'Unknown cost code')).join(', ')}</>;
}

function viewFacts(policy: ValuationPolicyView): Fact[] {
  const body = policy.body;
  const ids = Array.isArray(body.independentImpactCodeIds) ? body.independentImpactCodeIds.filter((entry): entry is string => typeof entry === 'string') : [];
  const facts: Fact[] = [
    ['Default valuation view', labelOf(DEFAULT_BASIS_LABELS, bodyText(body.defaultBasis))],
    ['Reporting currency', currenciesLabel(policy)],
    ['Time-based costs', labelOf(TIME_BASIS_RULE_LABELS, bodyText(body.timeBasisRule))],
  ];
  if (bodyText(body.timeBasisRule) === 'independent_components') facts.push(['Independent cost components', <IndependentCodes key="codes" ids={ids} />]);
  return facts;
}

/** "18 Oct 2026 15:59 · Kamran" with the self-decision badge; the record's dates keep the year (ruling 17). */
function useRecordFacts(policy: ValuationPolicyView): Fact[] {
  const dates = useFinanceDates();
  const facts: Fact[] = [
    ['Valid', dates.recordValidity(policy.effectiveFrom, validUntilOf(policy))],
    ['Author', <PolicyPerson key="author" id={policy.createdBy} />],
  ];
  if (policy.approvedAt) {
    const approver = policy.approvedBy ? <> · <PolicyPerson id={policy.approvedBy} /></> : null;
    facts.push(['Approved', <>{dates.recordDateTime(policy.approvedAt)}{approver} <SelfDecisionBadge selfDecided={policy.selfDecided} /></>]);
  }
  if (policy.backdateReason) facts.push(['Commissioning backdate', `${policy.backdateReason}${policy.restateApproved ? ' · approved figures in range get change proposals' : ''}`]);
  if (policy.notes) facts.push(['Notes', policyNoteText(policy.notes)]);
  return facts;
}

/**
 * Every stored setting of a policy version as label/value rows in three bento cards (owner 14 Dec 2026; page 55 ruling
 * 11, Ask 55.2): views and currency, the economic view and the record. No FX facts: money is USD only (owner decision
 * 9); the FX keys of stored versions 1–3 are not shown.
 */
export function PolicyFactGroups({ policy }: { policy: ValuationPolicyView }) {
  const impacts = useCodeList('impact-codes', { includeRetired: true });
  const more = hiddenPolicySettings(policy.body, impacts.items);
  const record = useRecordFacts(policy);
  const demand = bodyText(policy.body.demandRule);
  const economic: Fact[] = [['Lost sales', demand ? labelOf(DEMAND_RULE_LABELS, demand) : 'No economic view'], ...more.economic.map((s): Fact => [s.label, s.text])];
  return (
    <div className={GRID_CLASS} data-testid="policy-facts">
      <FactCard title="Views and currency" facts={viewFacts(policy)} />
      <FactCard title="Economic view" facts={economic} />
      <FactCard title="Record" facts={record} />
    </div>
  );
}
