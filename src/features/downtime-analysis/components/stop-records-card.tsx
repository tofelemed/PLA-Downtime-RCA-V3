import type { ProductionEventFilters } from '@/api/v2/queries/production-events';
import type { ProductionEventView } from '@/api/v2/types/events';
import { EventTable } from '@/features/event-hub/components/event-table';
import { useDeclaredScope } from '@/features/event-hub/hooks/use-declared-scope';
import type { DataTableEmpty } from '@/features/ux-kit/data-table';
import { Section } from '@/features/ux-kit/page-layout';
import type { DowntimeFilters } from '../model/downtime-filters';
import { drillEventQuery } from '../model/reason-drill';
import { stopRecordsHelp } from '../model/stop-records-help';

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
  /** event writers only (ruling 12): Code beside "Not coded" opens the page's Code dialog */
  onCode?: (event: ProductionEventView) => void;
}

/**
 * Stop records (page 14 rulings 4, 5, 8–15, 24): the report card look (UI review X20) with its heading for screen readers
 * (the views row names it) and the one help button, around the shared event table in its stop-list form.
 */
export function StopRecordsCard({ filters, onCode }: StopRecordsCardProps) {
  const declared = useDeclaredScope(filters.unitIds);
  return (
    <Section framed titleHidden title="Stop records" help={stopRecordsHelp({ declared })} attributes={{ 'data-testid': 'event-list-card' }}>
      <EventTable caption="Stop records" stopList query={stopRecordsQuery(filters)} onCode={onCode} empty={NO_STOPS} testId="downtime-stop-list" />
    </Section>
  );
}
