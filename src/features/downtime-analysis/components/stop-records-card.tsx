import type { ProductionEventFilters } from '@/api/v2/queries/production-events';
import type { ProductionEventView } from '@/api/v2/types/events';
import { EventTable } from '@/features/event-hub/components/event-table';
import { ReportCard } from '@/features/pla-analytics/components/report-card';
import type { DataTableEmpty } from '@/features/ux-kit/data-table';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import type { DowntimeFilters } from '../model/downtime-filters';
import { drillEventQuery } from '../model/reason-drill';

/** Ruling 15: an empty stop list says no stop was recorded, in stop words. */
const NO_STOPS: DataTableEmpty = { title: 'No stops recorded', text: 'No stop of these units overlaps this window.' };

/** The stops of the units, window and schedule class, every coding state (the request as before page 14). */
function stopRecordsQuery(filters: DowntimeFilters): ProductionEventFilters {
  const query = drillEventQuery(filters, null, []);
  delete query.codingStates;
  return query;
}

export interface StopRecordsCardProps {
  filters: DowntimeFilters;
  /** event writers only (ruling 12): Code on an uncoded stop opens the page's Code dialog */
  onCode?: (event: ProductionEventView) => void;
  /** event writers only (owner 13 Dec 2026): Close stop on an ongoing stop opens the page's Close stop dialog */
  onClose?: (event: ProductionEventView) => void;
  /** the card's notices, one line each behind its one "!" (none: no glyph) */
  notices?: readonly string[];
}

/**
 * Stop records (owner 13 Dec 2026, the global table): the card's heading for screen readers (the views row names it), no
 * "?" (no formula here), the card's notices as its one "!" in a slim head, then the shared event table in its stop-list
 * form — the whole row opens the stop, Code and Close stop are the writers' row actions.
 */
export function StopRecordsCard({ filters, onCode, onClose, notices = [] }: StopRecordsCardProps) {
  const glyph = notices.length > 0 ? <WarnGlyph text={notices} testId="stop-records-notices" /> : undefined;
  return (
    <ReportCard title="Stop records" titleHidden splitHead titleAside={glyph} testId="event-list-card">
      <EventTable caption="Stop records" stopList query={stopRecordsQuery(filters)} onCode={onCode} onClose={onClose} empty={NO_STOPS} testId="downtime-stop-list" />
    </ReportCard>
  );
}
