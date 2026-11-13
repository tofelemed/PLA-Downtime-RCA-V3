import type { ProductionEventView } from '@/api/v2/types/events';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { DurationText } from '@/features/ux-kit/duration-text';
import { labelOf, SCHEDULE_CLASS_LABELS } from '@/features/ux-kit/labels';
import { eventRowLabel, originCell, startCell, unitCell, type EventColumnContext } from './event-columns';
import { DurationSortHeader, StartSortHeader } from './event-sort-headers';
import { EventStateCell } from './event-state-cell';
import { AssetCell, OngoingText, ScheduleClassCell, StopReasonCell } from './stop-list-cells';
import { UnitLabel } from './unit-label';

type Column = DataTableColumn<ProductionEventView>;

/** The stop's duration, or "Ongoing 1 h 20 min" with the live glyph while it runs (ruling 13). */
function durationOf(event: ProductionEventView) {
  return <span data-testid="event-duration">{event.isOpen ? <OngoingText seconds={event.elapsedSeconds} /> : <DurationText seconds={event.durationSeconds} />}</span>;
}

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

/**
 * Below 640 px each stop is stacked lines (UI review X16): the start (the row's link), the duration and the unit; the
 * asset, the class and the source, muted; the reason or "Not coded" with Code; then the row's chips. Every column's fact
 * is kept; facts the stop does not have, and columns the band fixed, are left out.
 */
function stackedColumn(context: EventColumnContext): Column {
  const line2 = (event: ProductionEventView) => {
    const asset = assetOf(event, context);
    const scheduleClass = context.oneClass ? [] : [labelOf(SCHEDULE_CLASS_LABELS, event.classification.scheduleClass)];
    return [...(asset ? [asset] : []), ...scheduleClass, originCell(event)];
  };
  return {
    id: 'stop',
    header: 'Stop',
    cell: (event) => (
      <StackedCell
        testId="stop-stacked"
        lines={[
          { parts: [startCell(event, context), durationOf(event), ...(context.oneUnit ? [] : [<UnitLabel key="unit" unitId={event.unitId} />])], tone: 'strong', keepWhole: true },
          { parts: line2(event), tone: 'muted' },
          { parts: [reasonOf(event, context)] },
        ]}
        action={<EventStateCell event={event} stopList />}
      />
    ),
  };
}

/** The columns of a list of stops only (page 14 rulings 8–13): no declared tonnes, the class alone, coding in Reason. */
export function stopListColumns(context: EventColumnContext): Column[] {
  return context.narrow ? [stackedColumn(context)] : wideColumns(context);
}
