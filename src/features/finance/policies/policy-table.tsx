import { useNavigate } from 'react-router-dom';
import type { ValuationPolicyView } from '@/api/v2/types/valuation';
import { DataTable, type DataTableStatus, type PagerModel } from '@/features/ux-kit/data-table';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { useFinanceDates } from '../hooks/use-finance-dates';
import { policyColumns } from './policy-columns';

export interface PolicyTableProps {
  policies: readonly ValuationPolicyView[];
  pager?: PagerModel;
  status?: DataTableStatus;
}

/** Valuation policy versions newest first, 20 per page; a row opens the version's page (approval there). */
export function PolicyTable({ policies, pager, status }: PolicyTableProps) {
  const navigate = useNavigate();
  const dates = useFinanceDates();
  const wide = useMediaQuery('(min-width: 640px)', true);
  return (
    <DataTable
      caption="Policy versions"
      columns={policyColumns(dates, wide)}
      rows={policies}
      getRowKey={(policy) => policy.id}
      pager={pager}
      status={status}
      empty={{ title: 'No valuation policy versions', text: 'Create a policy version; losses stay unvalued until one is approved.' }}
      onRowClick={(policy) => navigate(`/finance/policies/${policy.id}`)}
      rowLabel={(policy) => `Valuation policy version ${policy.version}`}
    />
  );
}
