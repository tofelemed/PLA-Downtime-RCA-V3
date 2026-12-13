import type { ProductionEventView } from '@/api/v2/types/events';
import type { DataTableColumn } from '@/features/ux-kit/data-table';
import { labelOf, PHYSICAL_TYPE_LABELS } from '@/features/ux-kit/labels';
import { isProductionLoss } from '../model/production-loss';
import { DeclaredLossLine } from './declared-columns';
import { selectColumn, type EventColumnContext } from './event-columns';
import { stackedRowColumn } from './stop-list-columns';

const kindOf = (event: ProductionEventView) => labelOf(PHYSICAL_TYPE_LABELS, event.classification.physicalType);

/** A production loss day's declared loss as the stack's fourth line; none on any other event. */
const declaredLine = (event: ProductionEventView) => (isProductionLoss(event) && event.declaredFigures ? <DeclaredLossLine event={event} /> : null);

/**
 * The Event Hub list below 640 px (page 29 ruling 18): writers keep the tick box as a narrow first column, then each event
 * is one stacked row on page 14's builder — start · duration or "Production day" · unit; kind · class · asset;
 * the Reason cell with Code; the declared loss when there is one; the chips last. No sideways scroll at 390 px.
 */
export function eventNarrowColumns(context: EventColumnContext): DataTableColumn<ProductionEventView>[] {
  return [...selectColumn(context), stackedRowColumn(context, { id: 'event', header: 'Event', testId: 'event-stacked', states: 'hub', kind: kindOf, extraLine: declaredLine, withSource: false })];
}
