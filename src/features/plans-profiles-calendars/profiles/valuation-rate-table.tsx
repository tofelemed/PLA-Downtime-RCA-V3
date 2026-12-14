import { useState } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import { useValuationRates } from '@/api/v2/queries/profiles';
import type { ProfileView } from '@/api/v2/types/profiles';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataTable } from '@/features/ux-kit/data-table';
import { FocusedListNotice } from '@/features/ux-kit/focused-list-notice';
import { useAnchorFocus } from '@/features/ux-kit/use-anchor-focus';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { infiniteListState, useSeekAnchor } from '@/features/ux-kit/use-seek-anchor';
import { ActionIcon } from '@/lib/icons';
import { FormDialog } from '../components/form-dialog';
import { TableCard } from '../components/table-card';
import { valuationRatesHelp } from '../model/profile-page-help';
import { valuationRateColumns } from './valuation-rate-columns';
import { ValuationRateForm } from './valuation-rate-form';

export interface ValuationRateTableProps {
  profile: ProfileView;
  timezone: string;
}

/** The old product cost kept on a seeded profile, as the card's one "!": shown for review, never used until finance confirms it. */
function useLegacyCost(profile: ProfileView): string | undefined {
  const { text } = useNumberFormat();
  const legacy = profile.legacy?.standardRate;
  if (legacy === undefined || legacy === null) return undefined;
  return `Unconfirmed earlier cost: standard rate ${text(legacy)} (no currency) from the old master data, not used for valuation until finance confirms it.`;
}

/**
 * Margin / standard-cost versions of the profile: basis, value, currency, validity and approval (20 per page). A
 * full-width card, its "?", "!" and "Add valuation rate" at the right end of the head (owner 14 Dec 2026).
 */
export function ValuationRateTable({ profile, timezone }: ValuationRateTableProps) {
  const { canMaintainValuation, canApproveValuation } = useCapabilities();
  const anchor = useAnchorFocus('valuation-rate-');
  const rates = useValuationRates(profile.id, anchor.focus);
  const [adding, setAdding] = useState(false);
  const items = flattenPages(rates.data?.pages);
  const wide = useMediaQuery('(min-width: 640px)', true);
  const legacyCost = useLegacyCost(profile);
  useSeekAnchor(anchor, infiniteListState(rates));
  const add = canMaintainValuation && (
    <Button size="sm" className="whitespace-nowrap" onClick={() => setAdding(true)} data-testid="valuation-rate-add">
      <ActionIcon.add aria-hidden="true" />
      Add valuation rate
    </Button>
  );
  return (
    <TableCard title="Valuation rates" help={valuationRatesHelp()} warn={legacyCost} actions={add || undefined}>
      <div className="space-y-3" data-testid="valuation-rate-table">
        <FocusedListNotice anchor={anchor} what="valuation rates" />
        <FormDialog open={adding} onOpenChange={setAdding} title="Add valuation rate" info="Draft; a finance approver other than you approves it" testId="valuation-rate-dialog">
          <ValuationRateForm profileId={profile.id} uom={profile.quantityUom} timezone={timezone} onDone={() => setAdding(false)} />
        </FormDialog>
        <DataTable
          caption="Valuation rate versions"
          columns={valuationRateColumns({ timezone, withActions: canApproveValuation, wide })}
          rows={items}
          getRowKey={(r) => r.id}
          getRowAnchor={(r) => `valuation-rate-${r.id}`}
          status={{ isLoading: rates.isLoading, isError: rates.isError, error: rates.error, onRetry: () => void rates.refetch() }}
          empty={{ title: 'No valuation rates', text: 'No valuation rates: losses of this profile stay unvalued.' }}
        />
        {rates.hasNextPage && (
          <Button size="sm" variant="ghost" onClick={() => void rates.fetchNextPage()} disabled={rates.isFetchingNextPage}>
            Load older valuation rates
          </Button>
        )}
      </div>
    </TableCard>
  );
}
