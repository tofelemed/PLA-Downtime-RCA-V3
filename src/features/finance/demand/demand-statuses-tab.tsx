import { useDemandStatuses } from '@/api/v2/queries/demand-statuses';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { CardHelp } from '@/features/ux-kit/card-help';
import { DataTable } from '@/features/ux-kit/data-table';
import { FocusedListNotice } from '@/features/ux-kit/focused-list-notice';
import { Section } from '@/features/ux-kit/page-layout';
import { useAnchorFocus } from '@/features/ux-kit/use-anchor-focus';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { infiniteListState, useSeekAnchor } from '@/features/ux-kit/use-seek-anchor';
import { FinanceCardActions } from '../finance-header-actions';
import { useFinanceDates } from '../hooks/use-finance-dates';
import { demandHelp } from '../model/finance-help';
import { demandColumns } from './demand-columns';
import { useProductName } from './use-product-name';

const TITLE = 'Demand statuses';

/**
 * Demand statuses of the plant's products (SME V3): lost output counts as a lost sale only where an
 * approved status says the product was sold out; elsewhere the economic view shows the tonnes with no
 * lost-sales value, and without any status it stays unvalued. All of it is decided on the server. One framed card whose
 * head ends in "?" and "Add demand status draft" or the Read-only hint (owner 14 Dec 2026); Actions for finance
 * approvers only (ruling 8).
 */
export function DemandStatusesTab() {
  const { canApproveValuation } = useCapabilities();
  const dates = useFinanceDates();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const anchor = useAnchorFocus('demand-status-');
  const statuses = useDemandStatuses({ focus: anchor.focus });
  useSeekAnchor(anchor, infiniteListState(statuses.query));
  const productName = useProductName();
  const actions = (
    <>
      <CardHelp cardTitle={TITLE} content={demandHelp()} />
      <FinanceCardActions tab="demand" />
    </>
  );
  return (
    <div className="space-y-4" data-testid="demand-statuses-tab">
      <FocusedListNotice anchor={anchor} what="demand statuses" />
      <Section framed title={TITLE} actions={actions}>
        <DataTable
          caption="Demand statuses"
          columns={demandColumns({ dates, productName, withActions: canApproveValuation, wide })}
          rows={statuses.rows}
          getRowKey={(s) => s.id}
          getRowAnchor={(s) => `demand-status-${s.id}`}
          pager={statuses.pager}
          status={statuses.status}
          empty={{ title: 'No demand statuses', text: 'Without an approved status, the economic view of lost output stays unvalued.' }}
        />
      </Section>
    </div>
  );
}
