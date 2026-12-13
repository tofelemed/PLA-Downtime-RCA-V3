import type { ReactNode } from 'react';
import type { ProductionEventView } from '@/api/v2/types/events';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { labelOf, SCHEDULE_CLASS_LABELS } from '@/features/ux-kit/labels';
import { eventRowLabel, originCell, startCell, unitCell, type EventColumnContext } from './event-columns';
import { DurationSortHeader, StartSortHeader } from './event-sort-headers';
import { EventStateCell, type EventStateCellVariant } from './event-state-cell';
import { AssetCell, EventDuration, ScheduleClassCell, StopReasonCell } from './stop-list-cells';
import { UnitLabel } from './unit-label';

type Column = DataTableColumn<ProductionEventView>;

const durationOf = (event: ProductionEventView) => <EventDuration event={event} />;

const assetOf = (event: ProductionEventView, context: EventColumnContext) => (event.assetId && context.assetName ? context.assetName(event.assetId) : null);

const reasonOf = (event: ProductionEventView, context: EventColumnContext) => (
  <StopReasonCell event={event} reasonName={context.reasonName} codeLabel={eventRowLabel(event, context)} onCode={context.onCode} />
);

/** "Unit · asset", or "Asset" alone when one unit is in scope (ruling 10). */
function unitColumn(context: EventColumnContext): Column {
  if (context.oneUnit) return { id: 'unit', header: 'Asset', cell: (event) => <AssetCell name={assetOf(event, context)} /> };
  return { id: 'unit', header: 'Unit · asset', nowrap: true, cell: (event) => unitCell(event, context) };
}

/** From 640 px: Start, Duration, Unit · asset, Schedule class (none with one class chosen), Reason, States, Source. */
function wideColumns(context: EventColumnContext): Column[] {
  const classColumn: Column[] = context.oneClass ? [] : [{ id: 'class', header: 'Schedule class', cell: (event) => <ScheduleClassCell scheduleClass={event.classification.scheduleClass} /> }];
  return [
    { id: 'start', header: <StartSortHeader sort={context.sort} />, headerLabel: 'Start', nowrap: true, cell: (event) => startCell(event, context) },
    { id: 'duration', header: <DurationSortHeader sort={context.sort} />, headerLabel: 'Duration', nowrap: true, align: 'right', cell: durationOf },
    unitColumn(context),
    ...classColumn,
    { id: 'reason', header: 'Reason', cell: (event) => reasonOf(event, context) },
    { id: 'states', header: 'States', cell: (event) => <EventStateCell event={event} stopList /> },
    { id: 'origin', header: 'Source', nowrap: true, cell: originCell },
  ];
}

/** Opt-ins of the stacked row for a list of mixed events (the Event Hub, page 29 ruling 18). */
export interface StackedRowOptions {
  id: string;
  header: string;
  testId: string;
  /** the chips' form (default the stop lists') */
  states?: EventStateCellVariant;
  /** the kind first on line 2 ("Downtime · Unplanned · …") */
  kind?: (event: ProductionEventView) => string;
  /** a fourth line, e.g. the declared loss of a production loss day; null when the event has none */
  extraLine?: (event: ProductionEventView) => ReactNode | null;
  /** opt-out (the Event Hub, owner 13 Dec 2026: no Source): the source at the end of line 2 (default true) */
  withSource?: boolean;
}

const STOP_ROW: StackedRowOptions = { id: 'stop', header: 'Stop', testId: 'stop-stacked' };

/**
 * Below 640 px each event is stacked lines (UI review X16): the start (the row's link), the duration and the unit; the
 * kind (opt-in), the asset, the class and the source, muted; the reason or "Not coded" with Code; an extra line (opt-in);
 * then the row's chips. Every column's fact is kept; facts the event does not have, and columns the band fixed, are left
 * out.
 */
export function stackedRowColumn(context: EventColumnContext, options: StackedRowOptions = STOP_ROW): Column {
  const line2 = (event: ProductionEventView) => {
    const asset = assetOf(event, context);
    const assetPart = asset ? [asset] : [];
    const scheduleClass = context.oneClass ? [] : [labelOf(SCHEDULE_CLASS_LABELS, event.classification.scheduleClass)];
    // a mixed list names the kind first, its class beside it (page 29 ruling 18); a stop list leads with the asset
    const facts = options.kind ? [options.kind(event), ...scheduleClass, ...assetPart] : [...assetPart, ...scheduleClass];
    return options.withSource === false ? facts : [...facts, originCell(event)];
  };
  const extra = (event: ProductionEventView) => options.extraLine?.(event) ?? null;
  return {
    id: options.id,
    header: options.header,
    cell: (event) => (
      <StackedCell
        testId={options.testId}
        lines={[
          { parts: [startCell(event, context), durationOf(event), ...(context.oneUnit ? [] : [<UnitLabel key="unit" unitId={event.unitId} />])], tone: 'strong', keepWhole: true },
          { parts: line2(event), tone: 'muted' },
          { parts: [reasonOf(event, context)] },
          { parts: extra(event) ? [extra(event)] : [] },
        ]}
        action={<EventStateCell event={event} variant={options.states ?? 'stops'} />}
      />
    ),
  };
}

/** The columns of a list of stops only (page 14 rulings 8–13): no declared tonnes, the class alone, coding in Reason. */
export function stopListColumns(context: EventColumnContext): Column[] {
  return context.narrow ? [stackedRowColumn(context)] : wideColumns(context);
}
