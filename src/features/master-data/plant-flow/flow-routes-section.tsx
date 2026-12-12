import { useState } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import type { useFlowRoutes } from '@/api/v2/queries/plant-model';
import type { PlanningRefs } from '@/features/plans-profiles-calendars/hooks/use-planning-refs';
import { DataTable } from '@/features/ux-kit/data-table';
import { FocusedListNotice } from '@/features/ux-kit/focused-list-notice';
import { Section } from '@/features/ux-kit/page-layout';
import type { AnchorFocus } from '@/features/ux-kit/use-anchor-focus';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { ActionIcon } from '@/lib/icons';
import { useOperationTimes } from '../reliability/work-orders/work-order-times';
import { FlowRouteDialog } from './flow-route-dialog';
import { flowRouteColumns } from './flow-route-columns';
import { routesHelp } from './plant-flow-help';

export interface FlowRoutesSectionProps {
  refs: PlanningRefs;
  routes: ReturnType<typeof useFlowRoutes>;
  /** the `#flow-route-…` row a link asked for */
  anchor: AnchorFocus;
  canWrite: boolean;
}

/**
 * The routes of the material-flow map (page 48 rulings 14–18): a framed card with "Add route" (route writers) and its
 * help; the focused-list notice of an approval link; every version with its buffer facts; drafts decided on their
 * approval page. Below 640 px each route stacks.
 */
export function FlowRoutesSection({ refs, routes, anchor, canWrite }: FlowRoutesSectionProps) {
  const [adding, setAdding] = useState(false);
  const times = useOperationTimes(refs.timezone);
  const wide = useMediaQuery('(min-width: 640px)', true);
  const action = canWrite ? (
    // the dialog converts typed plant-local times: it opens once the plant zone is known (1.9 review fix 10)
    <Button type="button" onClick={() => setAdding(true)} disabled={refs.loading} data-testid="flow-route-new">
      <ActionIcon.add className="h-4 w-4" aria-hidden="true" />
      Add route
    </Button>
  ) : undefined;
  return (
    <Section framed title="Routes" actions={action} help={routesHelp()} attributes={{ 'data-testid': 'flow-routes-card' }}>
      <div className="space-y-2" data-testid="flow-routes-section">
        <FocusedListNotice anchor={anchor} what="routes" />
        <DataTable
          caption="Material-flow routes"
          columns={flowRouteColumns({ refs, times }, wide)}
          rows={routes.rows}
          getRowKey={(r) => r.id}
          getRowAnchor={(r) => `flow-route-${r.id}`}
          pager={routes.pager}
          status={routes.status}
          empty={{ title: 'No routes', text: 'Without routes no stop propagates between units: each unit counts its own losses only.' }}
        />
      </div>
      {adding && <FlowRouteDialog unitOptions={refs.unitOptions} timezone={refs.timezone} onDone={() => setAdding(false)} />}
    </Section>
  );
}
