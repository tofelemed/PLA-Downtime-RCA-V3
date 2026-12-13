import { Link } from 'react-router-dom';
import type { ProductionEventView } from '@/api/v2/types/events';
import { Checkbox } from '@/components/ui/checkbox';
import { unitHeading, type DataTableColumn } from '@/features/ux-kit/data-table';
import { LINK_CLASS } from '@/features/ux-kit/link-class';
import { labelOf, PHYSICAL_TYPE_LABELS, SCHEDULE_CLASS_LABELS, SOURCE_KIND_LABELS, sourceNameText } from '@/features/ux-kit/labels';
import { DurationSortHeader, StartSortHeader, type EventSortControl } from './event-sort-headers';
import { sameName } from '../model/name-repeats';
import { DeclaredFigureCell, DeclaredLossCell } from './declared-columns';
import { EventStateCell } from './event-state-cell';
import { AssetCell, EventDuration, StopReasonCell } from './stop-list-cells';
import { UnitLabel } from './unit-label';

export interface EventColumnContext {
  unitName: (id: string | null | undefined) => string;
  reasonName: (id: string | null | undefined) => string;
  /** E-1: asset names (absent: "—") */
  assetName?: (id: string | null | undefined) => string;
  dateTime: (iso: string | null | undefined) => string;
  /** plant-local date (the narrow date of other lists; a production loss day's Duration reads "Production day") */
  date?: (iso: string | null | undefined) => string;
  /** declared mode (the unit's policy, or a production loss event is listed): the Declared loss (t) column */
  declared?: boolean;
  /** query string of the list, so Back from the detail restores the filters */
  listSearch: string;
  prefetch: (id: string) => void;
  /** absent: no selection column (read-only users, drill lists) */
  selection?: {
    selectedIds: ReadonlySet<string>;
    toggle: (event: ProductionEventView, checked: boolean) => void;
    /** FE-07: tick every listed row (absent: no "select all" box) */
    toggleMany?: (events: readonly ProductionEventView[], checked: boolean) => void;
  };
  /** the rows listed so far ("select all listed") */
  rows?: readonly ProductionEventView[];
  /** FE-06 inline "Code" on uncoded rows (absent: no button) */
  onCode?: (event: ProductionEventView) => void;
  /** E-1: one list order, toggled from the Start and Duration headers (absent: fixed order, no toggle) */
  sort?: EventSortControl;
  /** page 14: a list of stops only — "stop" in the row names, the stop-list columns (`stop-list-columns.tsx`) */
  stopList?: boolean;
  /** stop lists: one unit in scope, so the unit column holds the asset (ruling 10) */
  oneUnit?: boolean;
  /** stop lists: one schedule class chosen, so no class column (ruling 9) */
  oneClass?: boolean;
  /** below 640 px: each event as stacked lines (UI review X16; page 14 stop lists and, page 29 ruling 18, the Event Hub) */
  narrow?: boolean;
  /**
   * 640–1279 px (Event Hub, fix rounds 1 and 2 of 29.3): the state chips fold into the Kind cell and the declared parts
   * and heading wrap, so the table fits its card
   */
  midWidth?: boolean;
}

/** E-1 Origin column: short words; the full label is the tooltip. */
const ORIGIN_SHORT: Readonly<Record<string, string>> = { manual: 'Manual', source: 'Source', derived: 'Derived', imported: 'Imported' };

/** The row's noun: "stop" on a list of stops only (page 14 ruling 15, invariant 22), else the event's kind. */
const kindOf = (event: ProductionEventView, context: EventColumnContext) => (context.stopList ? 'stop' : labelOf(PHYSICAL_TYPE_LABELS, event.classification.physicalType));

/** Kind, unit and start on the plant clock (never an id): names the row's checkbox and link. */
export function eventRowLabel(event: ProductionEventView, context: EventColumnContext): string {
  return `${kindOf(event, context)} on ${context.unitName(event.unitId)}, starting ${context.dateTime(event.startTime)}`;
}

/** The writers' tick box column (none for read-only users and drill lists); kept as a narrow first column on phones. */
export function selectColumn(context: EventColumnContext): DataTableColumn<ProductionEventView>[] {
  const selection = context.selection;
  if (!selection) return [];
  return [
    {
      id: 'select',
      header: selectAllHeader(context),
      headerLabel: 'Select',
      width: '2.5rem',
      cell: (event) => (
        <Checkbox
          checked={selection.selectedIds.has(event.id)}
          onCheckedChange={(checked) => selection.toggle(event, checked === true)}
          aria-label={`Select ${eventRowLabel(event, context)}`}
        />
      ),
    },
  ];
}

function selectAllHeader(context: EventColumnContext) {
  const { selection, rows = [] } = context;
  if (!selection?.toggleMany || rows.length === 0) return <span className="sr-only">Select</span>;
  const all = rows.every((event) => selection.selectedIds.has(event.id));
  return (
    <Checkbox
      checked={all}
      onCheckedChange={(checked) => selection.toggleMany?.(rows, checked === true)}
      aria-label={`Select all ${rows.length} listed events`}
      data-testid="select-all-listed"
    />
  );
}

/** The coding lives in the Reason cell once (page 29 ruling 14, page 14's cell): the reason, "Reviewed", or "Not coded" with Code. */
function reasonCell(event: ProductionEventView, context: EventColumnContext) {
  return <StopReasonCell event={event} reasonName={context.reasonName} codeLabel={eventRowLabel(event, context)} onCode={context.onCode} />;
}

/** The Event Hub's start link: the row is the link (owner 13 Dec 2026, Latest loss events' rows), so no link colour. */
const QUIET_LINK_CLASS = 'rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

/**
 * The start on the plant clock as the row's link to the event ("Open stop on …, starting 29 Oct 09:30"); `quiet` (the
 * Event Hub, whose whole row opens the event) reads as plain text.
 */
export function startCell(event: ProductionEventView, context: EventColumnContext, quiet = false) {
  return (
    <span data-testid="event-row" data-event-id={event.id}>
      <Link
        to={`/events/${event.id}`}
        state={{ listSearch: context.listSearch }}
        aria-label={`Open ${eventRowLabel(event, context)}`}
        className={quiet ? QUIET_LINK_CLASS : LINK_CLASS}
        onMouseEnter={() => context.prefetch(event.id)}
        onFocus={() => context.prefetch(event.id)}
      >
        {context.dateTime(event.startTime)}
      </Link>
    </span>
  );
}

/**
 * The kind with its schedule class under it (page 29 ruling 13: "Kind", the event page's word), keeping the column narrow;
 * `withSource` adds the source to that muted line, as the phone row reads it ("Unplanned · MQTT", fix round 29.3).
 */
export function kindCell(event: ProductionEventView, withSource = false) {
  return (
    <span className="block whitespace-nowrap" data-testid="event-kind">
      {labelOf(PHYSICAL_TYPE_LABELS, event.classification.physicalType)}
      <span className="block text-xs text-muted-foreground" data-testid="event-kind-detail">
        {labelOf(SCHEDULE_CLASS_LABELS, event.classification.scheduleClass)}
        {withSource && <> · {originCell(event)}</>}
      </span>
    </span>
  );
}

/** Where the event came from: the source's name in screen words ("MQTT", "PI", "Unit state"), else its kind in short words. */
export function originCell(event: ProductionEventView) {
  return (
    <span title={labelOf(SOURCE_KIND_LABELS, event.sourceKind)} data-testid="event-origin">
      {(event.sourceKind !== 'manual' && sourceNameText(event.source)) || ORIGIN_SHORT[event.sourceKind] || labelOf(SOURCE_KIND_LABELS, event.sourceKind)}
    </span>
  );
}

/** Unit name with the asset under it when the event names one that is not the unit's own name (most stops carry no asset). */
export function unitCell(event: ProductionEventView, context: EventColumnContext) {
  const asset = event.assetId && context.assetName ? context.assetName(event.assetId) : null;
  return (
    <div>
      <UnitLabel unitId={event.unitId} />
      {asset && !sameName(context.unitName(event.unitId), asset) && (
        <div className="text-xs text-muted-foreground" data-testid="event-asset">
          {asset}
        </div>
      )}
    </div>
  );
}

/** Declared mode: one column "Declared loss (t)" (the glossary's word, never "Lost"; page 29 ruling 16); `stacked` wraps its parts and heading. */
export function declaredLossColumn(stacked = false): DataTableColumn<ProductionEventView> {
  return { id: 'declared', ...unitHeading('Declared loss', 't'), align: 'right', wrapHeader: stacked, cell: (event) => <DeclaredLossCell event={event} stacked={stacked} /> };
}

/** 640–1279 px (fix round 2 of 29.3): "Kind · states", the kind with its class, then the state chips one per line. */
function foldedKindColumn(): DataTableColumn<ProductionEventView> {
  return {
    id: 'kind',
    header: 'Kind · states',
    cell: (event) => (
      <div>
        {kindCell(event)}
        <EventStateCell event={event} variant="hub" stacked />
      </div>
    ),
  };
}

const assetNameOf = (event: ProductionEventView, context: EventColumnContext) => (event.assetId && context.assetName ? context.assetName(event.assetId) : null);

/**
 * "Unit · asset"; with one unit in scope the unit is the same on every row (owner 13 Dec 2026: no repeated facts), so
 * "Asset" alone, and no column at all while no listed event names an asset.
 */
function unitColumns(context: EventColumnContext): DataTableColumn<ProductionEventView>[] {
  const anyAsset = (context.rows ?? []).some((event) => assetNameOf(event, context));
  const asset: DataTableColumn<ProductionEventView>[] = anyAsset ? [{ id: 'asset', header: 'Asset', cell: (event) => <AssetCell name={assetNameOf(event, context)} /> }] : [];
  if (context.oneUnit) return asset;
  if (context.midWidth) return [{ id: 'unit', header: 'Unit · asset', nowrap: true, cell: (event) => unitCell(event, context) }];
  const distinct = (event: ProductionEventView) => {
    const name = assetNameOf(event, context);
    return name && !sameName(context.unitName(event.unitId), name) ? name : null;
  };
  const assetColumn: DataTableColumn<ProductionEventView>[] = anyAsset ? [{ id: 'asset', header: 'Asset', cell: (event) => <AssetCell name={distinct(event)} /> }] : [];
  return [{ id: 'unit', header: 'Unit', nowrap: true, cell: (event) => <UnitLabel unitId={event.unitId} /> }, ...assetColumn];
}

/** Desktop (owner 13 Dec 2026: one value per cell): Kind and Class in their own columns. */
function kindColumns(): DataTableColumn<ProductionEventView>[] {
  return [
    { id: 'kind', header: 'Kind', nowrap: true, cell: (event) => <span data-testid="event-kind">{labelOf(PHYSICAL_TYPE_LABELS, event.classification.physicalType)}</span> },
    { id: 'class', header: 'Class', nowrap: true, cell: (event) => <span data-testid="event-kind-detail">{labelOf(SCHEDULE_CLASS_LABELS, event.classification.scheduleClass)}</span> },
  ];
}

/** Desktop declared mode: the declared loss, planned and actual in three columns (one value per cell). */
function declaredColumns(): DataTableColumn<ProductionEventView>[] {
  return [
    { id: 'declared', ...unitHeading('Declared loss', 't'), align: 'right', cell: (event) => <DeclaredFigureCell event={event} figure="shortfall" /> },
    { id: 'planned', ...unitHeading('Planned', 't'), align: 'right', cell: (event) => <DeclaredFigureCell event={event} figure="planned" /> },
    { id: 'actual', ...unitHeading('Actual', 't'), align: 'right', cell: (event) => <DeclaredFigureCell event={event} figure="actual" /> },
  ];
}

/**
 * Columns of the event list (page 29 ruling 13; owner 13 Dec 2026, like Latest loss events): start (sortable), duration
 * (sortable), unit with asset, kind, reason, the declared loss (declared mode) and states; no Source column. Below
 * 1280 px the state chips sit in the Kind cell and the declared parts and heading wrap (fix rounds 1 and 2 of 29.3).
 */
export function eventColumns(context: EventColumnContext): DataTableColumn<ProductionEventView>[] {
  const folded = context.midWidth === true;
  return [
    ...selectColumn(context),
    { id: 'start', header: <StartSortHeader sort={context.sort} />, headerLabel: 'Start', nowrap: true, cell: (event) => startCell(event, context, true) },
    { id: 'duration', header: <DurationSortHeader sort={context.sort} />, headerLabel: 'Duration', nowrap: true, align: 'right', cell: (event) => <EventDuration event={event} /> },
    ...unitColumns(context),
    ...(folded ? [foldedKindColumn()] : kindColumns()),
    { id: 'reason', header: 'Reason', cell: (event) => reasonCell(event, context) },
    ...(context.declared ? (folded ? [declaredLossColumn(true)] : declaredColumns()) : []),
    ...(folded ? [] : [{ id: 'states', header: 'States', cell: (event: ProductionEventView) => <EventStateCell event={event} variant="hub" /> }]),
  ];
}
