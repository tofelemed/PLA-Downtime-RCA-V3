import type { ValuationPolicyView } from '@/api/v2/types/valuation';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { DEFAULT_BASIS_LABELS, labelOf } from '@/features/ux-kit/labels';
import { PolicyPerson } from '../components/policy-person';
import { PolicyStatusBadge } from '../components/policy-status-badge';
import type { FinanceDates } from '../hooks/use-finance-dates';
import { currenciesLabel, policyStatus, validUntilOf } from '../model/policy-status';

type Column = DataTableColumn<ValuationPolicyView>;

const viewOf = (policy: ValuationPolicyView) => labelOf(DEFAULT_BASIS_LABELS, typeof policy.body.defaultBasis === 'string' ? policy.body.defaultBasis : null);

/** "Version 2" (the row marker the specs read) with its status badge and "In force" (ruling 4). */
const versionOf = (policy: ValuationPolicyView) => (
  <span className="inline-flex flex-wrap items-center gap-1.5">
    <span className="whitespace-nowrap" data-testid="policy-row" data-version={policy.version} data-status={policyStatus(policy)}>
      Version {policy.version}
    </span>
    <PolicyStatusBadge policy={policy} />
  </span>
);

/** "17 Oct 06:00 – open-ended" (ruling 17), ending where the server says its use ends (UI review 55.1); full instants in `title`. */
const validOf = (policy: ValuationPolicyView, dates: FinanceDates) => (
  <span className="whitespace-nowrap" title={dates.fullValidity(policy.effectiveFrom, validUntilOf(policy))}>
    {dates.listValidity(policy.effectiveFrom, validUntilOf(policy))}
  </span>
);

function wideColumns(dates: FinanceDates): Column[] {
  return [
    { id: 'version', header: 'Version', cell: versionOf },
    { id: 'valid', header: 'Valid', nowrap: true, cell: (p) => validOf(p, dates) },
    { id: 'basis', header: 'Default valuation view', cell: viewOf },
    { id: 'currencies', header: 'Reporting currencies', cell: currenciesLabel },
    { id: 'author', header: 'Author', cell: (p) => <PolicyPerson id={p.createdBy} /> },
  ];
}

/** Ruling 18: version with its badges; validity; view · currencies; author. */
function stackedColumn(dates: FinanceDates): Column {
  return {
    id: 'version',
    header: 'Policy version',
    cell: (p) => (
      <StackedCell
        testId="policy-stacked"
        lines={[
          { parts: [versionOf(p)], tone: 'strong' },
          { parts: [validOf(p, dates)], keepWhole: true },
          { parts: [viewOf(p), currenciesLabel(p)] },
          { parts: [<PolicyPerson key="author" id={p.createdBy} />], tone: 'muted' },
        ]}
      />
    ),
  };
}

/** The policy list's columns (page 55 rulings 4, 18): the wide table from 640 px, one stacked column below. */
export function policyColumns(dates: FinanceDates, wide: boolean): Column[] {
  return wide ? wideColumns(dates) : [stackedColumn(dates)];
}
