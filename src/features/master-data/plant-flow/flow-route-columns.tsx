import type { FlowRouteView } from '@/api/v2/types/plant-model';
import { approvalHref } from '@/features/approvals/approval-links';
import type { PlanningRefs } from '@/features/plans-profiles-calendars/hooks/use-planning-refs';
import { VersionActions } from '@/features/plans-profiles-calendars/profiles/version-actions';
import { StackedCell, type DataTableColumn, type StackedLine } from '@/features/ux-kit/data-table';
import { Quantity } from '@/features/ux-kit/quantity';
import { VersionStateBadge } from '@/features/ux-kit/version-state-badge';
import type { OperationTimes } from '../reliability/work-orders/work-order-times';
import { BufferAmount, LevelsText, RouteName } from './flow-route-cells';
import { bufferNameText, isBuffered, roleText } from './flow-route-text';

type Column = DataTableColumn<FlowRouteView>;

export interface FlowRouteColumnContext {
  refs: PlanningRefs;
  /** the short plant form ("26 Nov 02:30"), the year only outside the current plant year */
  times: OperationTimes;
}

/** "From 26 Nov 02:30" while open-ended, else "26 Nov 02:30 – 1 Dec 06:00" (page 48 ruling 16). */
const effectiveText = (route: FlowRouteView, times: OperationTimes) =>
  route.effectiveTo ? times.span(route.effectiveFrom, route.effectiveTo) : `From ${times.at(route.effectiveFrom)}`;

/** Ask 48.2: a draft is decided on its approval page, which returns to this row. */
const decideAt = (route: FlowRouteView) =>
  `${approvalHref({ kind: 'flow-route', id: route.id })}?back=${encodeURIComponent(`/master-data/plant-flow#flow-route-${route.id}`)}`;

function actionsOf(route: FlowRouteView, refs: PlanningRefs) {
  return <VersionActions resource="flow-routes" id={route.id} state={route.state} timezone={refs.timezone} authorId={route.createdBy} decideAt={decideAt(route)} />;
}

/**
 * Ruling 15, owner 14 Dec 2026: one value per cell — the route's name alone first, its operating levels in their own column
 * (P6 removed Yield); the figure headings on two lines; every value the server's.
 */
function wideColumns({ refs, times }: FlowRouteColumnContext): Column[] {
  const unitName = (id: string) => refs.unitName(id);
  return [
    { id: 'route', header: 'Route', nowrap: true, cell: (r) => <RouteName route={r} unitName={unitName} /> },
    { id: 'role', header: 'Role', nowrap: true, cell: (r) => roleText(r) },
    { id: 'buffer', header: 'Buffer', nowrap: true, cell: (r) => bufferNameText(r) },
    { id: 'levels', header: 'Operating levels', align: 'right', nowrap: true, wrapHeader: true, cell: (r) => <LevelsText route={r} prefixed={false} /> },
    { id: 'usable', header: 'Usable inventory', align: 'right', nowrap: true, wrapHeader: true, cell: (r) => <BufferAmount route={r} value={r.usableInventory} /> },
    { id: 'draw', header: 'Downstream draw / h', align: 'right', nowrap: true, wrapHeader: true, cell: (r) => <BufferAmount route={r} value={r.drawRatePerHour} /> },
    { id: 'effective', header: 'Effective', nowrap: true, cell: (r) => effectiveText(r, times) },
    { id: 'state', header: 'State', nowrap: true, cell: (r) => <VersionStateBadge state={r.state} /> },
    { id: 'actions', header: 'Actions', nowrap: true, cell: (r) => actionsOf(r, refs) },
  ];
}

/** "usable 40 t · draw 2 t/h · refill 2 t/h" for a buffered route, nothing for a direct one. */
function bufferFacts(route: FlowRouteView) {
  if (!isBuffered(route)) return [];
  const usable = route.usableInventory ? <>usable <Quantity value={route.usableInventory} uom={route.inventoryUom} /></> : 'usable not set';
  const draw = route.drawRatePerHour ? <>draw <Quantity value={route.drawRatePerHour} uom={route.inventoryUom} />/h</> : 'draw not set';
  const refill = route.refillRatePerHour ? <>refill <Quantity value={route.refillRatePerHour} uom={route.inventoryUom} />/h</> : 'refill not set';
  return [usable, draw, refill];
}

/** Ruling 18: below 640 px each route stacks: route · role; notes; buffer facts; levels; effective and state. */
function stackedLines(route: FlowRouteView, { refs, times }: FlowRouteColumnContext): StackedLine[] {
  const levels = route.minOperatingLevel || route.maxOperatingLevel ? [<LevelsText key="levels" route={route} />] : [];
  return [
    { parts: [`${refs.unitName(route.fromUnitId)} → ${refs.unitName(route.toUnitId)}`, roleText(route)], tone: 'strong' },
    { parts: route.notes ? [route.notes] : [], tone: 'muted' },
    { parts: [bufferNameText(route), ...bufferFacts(route)] },
    { parts: levels },
    { parts: [effectiveText(route, times)], badge: <VersionStateBadge state={route.state} />, keepWhole: true },
  ];
}

/** The route table's columns: the wide table from 640 px, one stacked column below (no sideways scroll at 390). */
export function flowRouteColumns(context: FlowRouteColumnContext, wide: boolean): Column[] {
  if (wide) return wideColumns(context);
  const cell = (r: FlowRouteView) => <StackedCell testId="flow-route-stacked" lines={stackedLines(r, context)} action={actionsOf(r, context.refs)} />;
  return [{ id: 'route', header: 'Route', cell }];
}
