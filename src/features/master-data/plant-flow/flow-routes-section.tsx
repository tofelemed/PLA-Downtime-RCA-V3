import type { ReactNode } from 'react';
import type { useFlowRoutes } from '@/api/v2/queries/plant-model';
import type { PlanningRefs } from '@/features/plans-profiles-calendars/hooks/use-planning-refs';
import { DataTable } from '@/features/ux-kit/data-table';
import { FocusedListNotice } from '@/features/ux-kit/focused-list-notice';
import { Section } from '@/features/ux-kit/page-layout';
import type { AnchorFocus } from '@/features/ux-kit/use-anchor-focus';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { useOperationTimes } from '../reliability/work-orders/work-order-times';
import { flowRouteColumns } from './flow-route-columns';
import { routesHelp } from './plant-flow-help';

export interface FlowRoutesSectionProps {
  refs: PlanningRefs;
  routes: ReturnType<typeof useFlowRoutes>;
  /** the `#flow-route-…` row a link asked for */
  anchor: AnchorFocus;
  /** "Add route" (route writers), at the right end of the card head */
  action?: ReactNode;
}

/**
 * The routes of the material-flow map (page 48 rulings 14–18): a framed card with its "?" (the cover formula and the
 * rules a stop follows); the focused-list notice of an approval link; every version with its buffer facts; drafts decided
 * on their approval page. Below 640 px each route stacks. "Add route" at the right end of the head (owner 14 Dec 2026).
 */
export function FlowRoutesSection({ refs, routes, anchor, action }: FlowRoutesSectionProps) {
  const times = useOperationTimes(refs.timezone);
  const wide = useMediaQuery('(min-width: 640px)', true);
  return (
    <Section framed title="Routes" help={routesHelp()} actions={action} attributes={{ 'data-testid': 'flow-routes-card' }}>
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
    </Section>
  );
}
