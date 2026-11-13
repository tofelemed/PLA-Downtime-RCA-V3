import type { ReactNode } from 'react';
import type { ProductionEventFilters } from '@/api/v2/queries/production-events';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import type { DataTableEmpty } from '@/features/ux-kit/data-table';
import { Section } from '@/features/ux-kit/page-layout';
import type { EventColumnContext } from './event-columns';
import { EventTable } from './event-table';

export interface EventListCardProps {
  query: ProductionEventFilters;
  selection?: EventColumnContext['selection'];
  onCode?: EventColumnContext['onCode'];
  sort?: EventColumnContext['sort'];
  empty?: DataTableEmpty;
  /** the card head's actions: the selection toolbar, then New event or the read-only badge */
  actions?: ReactNode;
  /** the card's one help button, last in its head */
  help?: CardHelpContent;
  /** opt-in: the card title (default "Events") */
  title?: string;
  /** opt-in: test id of the table (default "event-list") */
  testId?: string;
}

/**
 * The Event Hub list as the framed report card "Events" (page 29 ruling 10): the head holds the actions and the one help
 * button; the frame gives the table the report look (compact rows, one header look, its own empty line). Event rows are
 * facts, not period figures: no Provisional marker (Window figures carries it).
 */
export function EventListCard({ actions, help, title = 'Events', ...table }: EventListCardProps) {
  return (
    <Section framed title={title} actions={actions} help={help} attributes={{ 'data-testid': 'event-list-card' }}>
      <EventTable caption="Production events" {...table} />
    </Section>
  );
}
