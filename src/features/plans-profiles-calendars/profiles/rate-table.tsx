import { useState } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import { useProfileRates } from '@/api/v2/queries/profiles';
import { RATE_KINDS, type ProfileView, type RateView } from '@/api/v2/types/profiles';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataTable } from '@/features/ux-kit/data-table';
import { FocusedListNotice } from '@/features/ux-kit/focused-list-notice';
import { useAnchorFocus } from '@/features/ux-kit/use-anchor-focus';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { infiniteListState, useSeekAnchor } from '@/features/ux-kit/use-seek-anchor';
import { ActionIcon } from '@/lib/icons';
import { FormDialog } from '../components/form-dialog';
import { TableCard } from '../components/table-card';
import { ratesHelp } from '../model/profile-page-help';
import { rateColumns } from './rate-columns';
import { RateForm } from './rate-form';

export interface RateTableProps {
  profile: ProfileView;
  timezone: string;
}

/** Rows in kind order (nameplate … forecast are separate values), versions in order within a kind. */
function byKind(rates: readonly RateView[]): RateView[] {
  const order = new Map<string, number>(RATE_KINDS.map((kind, index) => [kind, index]));
  return [...rates].sort((a, b) => (order.get(a.rateKind) ?? 99) - (order.get(b.rateKind) ?? 99) || a.version - b.version);
}

/**
 * Effective-dated rate versions of a profile (20 per page): kind × version with the server's per-second
 * conversion; add a draft, approve (overlaps refused by the server with the conflicting version), retire. A full-width
 * card, its "?" and "Add rate version" at the right end of the head (owner 14 Dec 2026).
 * A deep link (`#rate-<id>`) opens the page holding the version, sought on the server when not loaded.
 */
export function RateTable({ profile, timezone }: RateTableProps) {
  const { canWriteProfiles, canApproveProfiles } = useCapabilities();
  const anchor = useAnchorFocus('rate-');
  const rates = useProfileRates(profile.id, anchor.focus);
  const [adding, setAdding] = useState(false);
  const items = byKind(flattenPages(rates.data?.pages));
  const wide = useMediaQuery('(min-width: 640px)', true);
  useSeekAnchor(anchor, infiniteListState(rates));
  const add = canWriteProfiles && (
    <Button size="sm" className="whitespace-nowrap" onClick={() => setAdding(true)} data-testid="rate-add">
      <ActionIcon.add aria-hidden="true" />
      Add rate version
    </Button>
  );
  return (
    <TableCard title="Rates" help={ratesHelp()} actions={add || undefined}>
      <div className="space-y-3" data-testid="rate-table">
        <FocusedListNotice anchor={anchor} what="rate versions" />
        <FormDialog open={adding} onOpenChange={setAdding} title="Add rate version" info="Draft; another manager approver approves it" testId="rate-dialog">
          <RateForm profileId={profile.id} timebase={profile.rateTimebase} uom={profile.quantityUom} timezone={timezone} onDone={() => setAdding(false)} />
        </FormDialog>
        <DataTable
          caption="Rate versions"
          columns={rateColumns({ profile, timezone, withActions: canApproveProfiles, wide })}
          rows={items}
          getRowKey={(r) => r.id}
          getRowAnchor={(r) => `rate-${r.id}`}
          status={{ isLoading: rates.isLoading, isError: rates.isError, error: rates.error, onRetry: () => void rates.refetch() }}
          empty={{ title: 'No rate versions', text: 'No rate versions yet. Plans need approved planning and sustained rates.' }}
        />
        {rates.hasNextPage && (
          <Button size="sm" variant="ghost" onClick={() => void rates.fetchNextPage()} disabled={rates.isFetchingNextPage}>
            Load older rate versions
          </Button>
        )}
      </div>
    </TableCard>
  );
}
