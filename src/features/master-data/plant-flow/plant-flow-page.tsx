import { useMemo, useState } from 'react';
import { useApprovedFlowRoutes, useFlowRoutes } from '@/api/v2/queries/plant-model';
import type { BufferLevelView, FlowRouteView } from '@/api/v2/types/plant-model';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { usePlanningRefs, type PlanningRefs } from '@/features/plans-profiles-calendars/hooks/use-planning-refs';
import { Button } from '@/features/ux-kit/controls/button';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { useAnchorFocus } from '@/features/ux-kit/use-anchor-focus';
import { infiniteListState, useSeekAnchor } from '@/features/ux-kit/use-seek-anchor';
import { ActionIcon } from '@/lib/icons';
import { PlantEquipmentPage } from '../plant-equipment/plant-equipment-page';
import { BufferLevelsSection } from './buffer-levels-section';
import { FlowRouteDialog } from './flow-route-dialog';
import { FlowRoutesSection } from './flow-routes-section';
import { routeKeyOf, type BufferOption } from './plant-flow-form-model';

/**
 * The buffers a level can be recorded for (every approved buffered route, not only the table's page), with their
 * inventory unit for the dialog (page 48 ruling 22), and each buffer's name for the levels table (ruling 19).
 */
function useApprovedBuffers(refs: PlanningRefs) {
  const approved = useApprovedFlowRoutes();
  return useMemo(() => {
    const buffered = approved.items.filter((r): r is FlowRouteView & { inventoryUom: string } => Boolean(r.inventoryUom));
    const options: BufferOption[] = buffered.map((r) => ({
      value: routeKeyOf(r),
      label: `${refs.unitName(r.fromUnitId)} → ${refs.unitName(r.toUnitId)}${r.bufferName ? ` (${r.bufferName})` : ''}`,
      uom: r.inventoryUom,
    }));
    const names = new Map(approved.items.filter((r) => r.bufferName).map((r) => [routeKeyOf(r), r.bufferName as string]));
    const nameOf = (level: BufferLevelView) => names.get(routeKeyOf(level)) ?? null;
    return { options, nameOf };
  }, [approved.items, refs]);
}

const ADD_REASON_ID = 'flow-route-new-reason';

/** "Add route" at the right end of the Routes card head (small, primary, route writers); the dialog converts typed plant-local times, so it waits for the plant zone (1.9 review fix 10). */
function AddRoute({ loading, onOpen }: { loading: boolean; onOpen: () => void }) {
  return (
    <>
      <DisabledReason id={ADD_REASON_ID} reason={loading ? 'Loading the plant time zone…' : null} />
      <Button type="button" size="sm" onClick={onOpen} disabled={loading} aria-describedby={loading ? ADD_REASON_ID : undefined} data-testid="flow-route-new">
        <ActionIcon.add aria-hidden="true" />
        Add route
      </Button>
    </>
  );
}

/**
 * `/master-data/plant-flow` (SME E2, page 48; Configuration › Plant & equipment › Plant flow, owner 14 Dec 2026): the
 * plant's material-flow map — which unit feeds which, through which buffer — and recorded buffer levels, two cards one
 * under the other. An upstream stop first consumes the buffer's cover; only the rest starves the downstream unit, charged
 * to the upstream stop (all computed by the server). Route writers add drafts, manager approvers
 * decide them on the approval page; period writers read the routes and record levels (Ask 48.3). "Add route" sits in the
 * Routes card head (owner 14 Dec 2026).
 */
export function PlantFlowPage() {
  const { canWriteProfiles, canWritePeriods } = useCapabilities();
  const refs = usePlanningRefs();
  const anchor = useAnchorFocus('flow-route-');
  const routes = useFlowRoutes(anchor.focus);
  useSeekAnchor(anchor, infiniteListState(routes.query));
  const buffers = useApprovedBuffers(refs);
  const [adding, setAdding] = useState(false);
  const action = canWriteProfiles ? <AddRoute loading={refs.loading} onOpen={() => setAdding(true)} /> : undefined;
  return (
    <PlantEquipmentPage alsoAllowed={canWriteProfiles || canWritePeriods}>
      <FlowRoutesSection refs={refs} routes={routes} anchor={anchor} action={action} />
      <BufferLevelsSection refs={refs} bufferOptions={buffers.options} bufferNameOf={buffers.nameOf} canWrite={canWritePeriods} />
      {adding && <FlowRouteDialog unitOptions={refs.unitOptions} timezone={refs.timezone} onDone={() => setAdding(false)} />}
    </PlantEquipmentPage>
  );
}
