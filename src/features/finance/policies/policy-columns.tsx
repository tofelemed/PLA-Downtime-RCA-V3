import type { ValuationPolicyView } from '@/api/v2/types/valuation';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { DEFAULT_BASIS_LABELS, labelOf } from '@/features/ux-kit/labels';
import { PolicyPerson } from '../components/policy-person';
import { PolicyStatusBadge } from '../components/policy-status-badge';
import type { FinanceDates } from '../hooks/use-finance-dates';
import { policyStatus, validUntilOf } from '../model/policy-status';

type Column = DataTableColumn<ValuationPolicyView>;

const viewOf = (policy: ValuationPolicyView) => labelOf(DEFAULT_BASIS_LABELS, typeof policy.body.defaultBasis === 'string' ? policy.body.defaultBasis : null);

/** "Version 2", the row marker the specs read. */
const versionOf = (policy: ValuationPolicyView) => (
  <span className="whitespace-nowrap" data-testid="policy-row" data-version={policy.version} data-status={policyStatus(policy)}>
    Version {policy.version}
  </span>
);
const statusOf = (policy: ValuationPolicyView) => <PolicyStatusBadge policy={policy} />;

/** "17 Oct 06:00 – open-ended" (ruling 17), ending where the server says its use ends (UI review 55.1); full instants in `title`. */
const validOf = (policy: ValuationPolicyView, dates: FinanceDates) => (
  <span className="whitespace-nowrap" title={dates.fullValidity(policy.effectiveFrom, validUntilOf(policy))}>
    {dates.listValidity(policy.effectiveFrom, validUntilOf(policy))}
  </span>
);

function wideColumns(dates: FinanceDates): Column[] {
  return [
    { id: 'version', header: 'Version', nowrap: true, cell: versionOf },
    { id: 'status', header: 'Status', nowrap: true, cell: statusOf },
    { id: 'valid', header: 'Valid', nowrap: true, cell: (p) => validOf(p, dates) },
    { id: 'basis', header: 'Default valuation view', cell: viewOf },
    { id: 'author', header: 'Author', cell: (p) => <PolicyPerson id={p.createdBy} /> },
  ];
}

/** Ruling 18: version with its badge; validity; view; author. */
function stackedColumn(dates: FinanceDates): Column {
  return {
    id: 'version',
    header: 'Policy version',
    cell: (p) => (
      <StackedCell
        testId="policy-stacked"
        lines={[
          { parts: [versionOf(p), statusOf(p)] },
          { parts: [validOf(p, dates)], keepWhole: true },
          { parts: [viewOf(p)] },
          { parts: [<PolicyPerson key="author" id={p.createdBy} />], tone: 'muted' },
        ]}
      />
    ),
  };
}

/**
 * The policy list's columns (owner 14 Dec 2026: one value per cell, no constant column — USD only, so no currency
 * column): version, status, validity, view, author from 640 px; one stacked column below (ruling 18).
 */
export function policyColumns(dates: FinanceDates, wide: boolean): Column[] {
  return wide ? wideColumns(dates) : [stackedColumn(dates)];
}
