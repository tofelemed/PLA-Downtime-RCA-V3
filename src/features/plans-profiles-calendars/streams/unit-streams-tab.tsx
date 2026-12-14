import { useMemo } from 'react';
import { useApprovedUnitStreams, useUnitStreams } from '@/api/v2/queries/plant-model';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataTable } from '@/features/ux-kit/data-table';
import { FocusedListNotice } from '@/features/ux-kit/focused-list-notice';
import { useAnchorFocus } from '@/features/ux-kit/use-anchor-focus';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { infiniteListState, useSeekAnchor } from '@/features/ux-kit/use-seek-anchor';
import { ChooseUnitEmpty } from '../components/choose-unit-empty';
import { TableCard } from '../components/table-card';
import { usePlanningRefs } from '../hooks/use-planning-refs';
import { useUnitParam } from '../hooks/use-unit-param';
import { streamsHelp } from '../model/profiles-help';
import { ProfilesFilters } from '../profiles/profiles-filters';
import { AddUnitStream } from './add-unit-stream';
import { StreamRunsPanel } from './stream-runs-panel';
import { unitStreamColumns } from './unit-stream-columns';

/** The run form offers every approved stream of the unit, not only those on the table's current page. */
function useStreamOptions(unitId: string) {
  const approved = useApprovedUnitStreams(unitId);
  return useMemo(() => [...new Set(approved.items.map((s) => s.code))].map((code) => ({ value: code, label: code })), [approved.items]);
}

/**
 * Streams of a unit (SME E6 / LA-10): parallel trains or lines with their share of the unit's rate, and
 * the products they run. With runs recorded, each product gets the capacity of the stream time it ran
 * (concurrent products are never counted twice); without, the unit is one stream as before. The card head (owner 14 Dec
 * 2026) holds the unit filter on the left and the "?" and "Add stream" (disabled with its reason until a unit is chosen)
 * at the right; the Stream runs card follows, full width.
 */
export function UnitStreamsTab() {
  const { canWritePeriods, canApproveProfiles } = useCapabilities();
  const refs = usePlanningRefs();
  const wide = useMediaQuery('(min-width: 640px)', true);
  // a deep link names the unit of the linked row (`?unitId=…#…`); the choice stays in the URL
  const [unitId] = useUnitParam();
  const anchor = useAnchorFocus('unit-stream-');
  const streams = useUnitStreams(unitId, anchor.focus);
  useSeekAnchor(anchor, infiniteListState(streams.query));
  const streamOptions = useStreamOptions(unitId);
  return (
    <div className="space-y-4" data-testid="unit-streams-tab">
      {unitId && <FocusedListNotice anchor={anchor} what="streams" />}
      <TableCard title="Streams" filters={<ProfilesFilters tab="streams" refs={refs} />} help={streamsHelp()} actions={<AddUnitStream />}>
        {unitId ? (
          <DataTable
            caption="Unit streams"
            columns={unitStreamColumns({ refs, withActions: canApproveProfiles, wide })}
            rows={streams.rows}
            getRowKey={(s) => s.id}
            getRowAnchor={(s) => `unit-stream-${s.id}`}
            pager={streams.pager}
            status={streams.status}
            empty={{ title: 'No streams', text: 'No streams: the unit is one stream and every product uses the whole period.' }}
          />
        ) : (
          <ChooseUnitEmpty what="streams and the products they run" />
        )}
      </TableCard>
      {unitId && <StreamRunsPanel unitId={unitId} refs={refs} streamOptions={streamOptions} canWrite={canWritePeriods} />}
    </div>
  );
}
