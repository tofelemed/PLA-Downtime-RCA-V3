import { useNavigate } from 'react-router-dom';
import type { FxRateView } from '@/api/v2/types/valuation';
import { DataTable, type DataTableEmpty, type DataTableStatus, type PagerModel } from '@/features/ux-kit/data-table';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { useFinanceDates } from '../hooks/use-finance-dates';
import { fxRateColumns } from './fx-rate-columns';

export interface FxRateTableProps {
  rates: readonly FxRateView[];
  pager?: PagerModel;
  status?: DataTableStatus;
  empty?: DataTableEmpty;
}

/** Exchange rate versions in server order, 20 per page; the rate is the server's decimal string, unrounded. */
export function FxRateTable({ rates, pager, status, empty }: FxRateTableProps) {
  const navigate = useNavigate();
  const dates = useFinanceDates();
  const { digits } = useNumberFormat();
  const wide = useMediaQuery('(min-width: 640px)', true);
  return (
    <DataTable
      caption="Exchange rates"
      columns={fxRateColumns({ dates, digits, wide })}
      rows={rates}
      getRowKey={(rate) => rate.id}
      pager={pager}
      status={status}
      empty={empty}
      onRowClick={(rate) => navigate(`/finance/fx/${rate.id}`)}
      rowLabel={(rate) => `${rate.fromCurrency} to ${rate.toCurrency} version ${rate.version}`}
    />
  );
}
