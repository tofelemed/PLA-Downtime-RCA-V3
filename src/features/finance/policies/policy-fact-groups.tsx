import type { ReactNode } from 'react';
import { useCodeList } from '@/api/v2/queries/codes-admin';
import type { ValuationPolicyView } from '@/api/v2/types/valuation';
import { InlineError } from '@/features/ux-kit/errors/inline-error';
import { policyNoteText } from '@/features/ux-kit/format/built-in-default';
import { DEFAULT_BASIS_LABELS, DEMAND_RULE_LABELS, FX_DATE_RULE_LABELS, FX_POLICY_LABELS, FX_RATE_TYPE_LABELS, labelOf, TIME_BASIS_RULE_LABELS } from '@/features/ux-kit/labels';
import { SelfDecisionBadge } from '@/features/ux-kit/self-decision-badge';
import { Fact } from '../components/fact';
import { PolicyPerson } from '../components/policy-person';
import { useFinanceDates } from '../hooks/use-finance-dates';
import { hiddenPolicySettings, type PolicySetting } from '../model/policy-settings';
import { currenciesLabel, validUntilOf } from '../model/policy-status';

const bodyText = (value: unknown): string | null => (typeof value === 'string' ? value : null);

/** A setting an older version does not state: the default valuation uses, named (page 55 F15). */
function stated(labels: Readonly<Record<string, string>>, value: unknown, fallback: string): string {
  const text = bodyText(value);
  return text ? labelOf(labels, text) : `Not stated: valuation uses ${labelOf(labels, fallback)}`;
}

/** One titled group of facts: a sub-heading, no frame (ruling 11). */
function FactGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-semibold">{title}</h3>
      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{children}</dl>
    </div>
  );
}

const settingFacts = (settings: readonly PolicySetting[]) => settings.map((s) => <Fact key={s.label} label={s.label}>{s.text}</Fact>);

/** Names of the impact codes counted as independent cost components (never their ids). */
function IndependentCodes({ ids }: { ids: readonly string[] }) {
  const impacts = useCodeList('impact-codes', { includeRetired: true });
  if (ids.length === 0) return <>None</>;
  if (impacts.isLoading) return <>Loading…</>;
  if (impacts.isError) return <InlineError title="Could not load the impact codes." error={impacts.error} onRetry={() => void impacts.refetch()} />;
  return <>{ids.map((id) => impacts.items.find((entry) => entry.id === id)).map((code) => (code ? `${code.code} · ${code.name}` : 'Unknown impact code')).join(', ')}</>;
}

function ViewsGroup({ policy }: { policy: ValuationPolicyView }) {
  const body = policy.body;
  const ids = Array.isArray(body.independentImpactCodeIds) ? body.independentImpactCodeIds.filter((entry): entry is string => typeof entry === 'string') : [];
  return (
    <FactGroup title="Views and currencies">
      <Fact label="Default valuation view">{labelOf(DEFAULT_BASIS_LABELS, bodyText(body.defaultBasis))}</Fact>
      <Fact label="Reporting currencies">{currenciesLabel(policy)}</Fact>
      <Fact label="Time-based costs">{labelOf(TIME_BASIS_RULE_LABELS, bodyText(body.timeBasisRule))}</Fact>
      {bodyText(body.timeBasisRule) === 'independent_components' && (
        <Fact label="Independent cost components">
          <IndependentCodes ids={ids} />
        </Fact>
      )}
    </FactGroup>
  );
}

/** "18 Oct 2026 15:59 · Kamran" with the self-decision badge; the record's dates keep the year (ruling 17). */
function RecordGroup({ policy }: { policy: ValuationPolicyView }) {
  const dates = useFinanceDates();
  return (
    <FactGroup title="Record">
      <Fact label="Valid">{dates.recordValidity(policy.effectiveFrom, validUntilOf(policy))}</Fact>
      <Fact label="Author">
        <PolicyPerson id={policy.createdBy} />
      </Fact>
      {policy.approvedAt && (
        <Fact label="Approved">
          {dates.recordDateTime(policy.approvedAt)}
          {policy.approvedBy && (
            <>
              {' · '}
              <PolicyPerson id={policy.approvedBy} />
            </>
          )}{' '}
          <SelfDecisionBadge selfDecided={policy.selfDecided} />
        </Fact>
      )}
      {policy.backdateReason && (
        <Fact label="Commissioning backdate">
          {policy.backdateReason}
          {policy.restateApproved ? ' · approved figures in range get change proposals' : ''}
        </Fact>
      )}
      {policy.notes && <Fact label="Notes">{policyNoteText(policy.notes)}</Fact>}
    </FactGroup>
  );
}

/**
 * Every stored setting of a policy version in four titled groups (page 55 ruling 11, Ask 55.2): views and currencies,
 * exchange rates, the economic view and the record; the settings the page used to hide join their groups.
 */
export function PolicyFactGroups({ policy }: { policy: ValuationPolicyView }) {
  const impacts = useCodeList('impact-codes', { includeRetired: true });
  const more = hiddenPolicySettings(policy.body, impacts.items);
  const body = policy.body;
  return (
    <div className="space-y-4" data-testid="policy-facts">
      <ViewsGroup policy={policy} />
      <FactGroup title="Exchange rates">
        <Fact label="Currency conversion">{labelOf(FX_POLICY_LABELS, bodyText(body.fxPolicy))}</Fact>
        <Fact label="Exchange-rate table">{stated(FX_RATE_TYPE_LABELS, body.fxRateType, 'economic')}</Fact>
        <Fact label="Rate date">{stated(FX_DATE_RULE_LABELS, body.fxDateRule, 'event_date')}</Fact>
        {settingFacts(more.rates)}
      </FactGroup>
      <FactGroup title="Economic view">
        <Fact label="Lost sales">{bodyText(body.demandRule) ? labelOf(DEMAND_RULE_LABELS, bodyText(body.demandRule)) : 'No economic view'}</Fact>
        {settingFacts(more.economic)}
      </FactGroup>
      <RecordGroup policy={policy} />
    </div>
  );
}
