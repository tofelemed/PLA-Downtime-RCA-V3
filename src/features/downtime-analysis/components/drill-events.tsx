import type { ProductionEventView } from '@/api/v2/types/events';
import { Button } from '@/features/ux-kit/controls/button';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { EventTable } from '@/features/event-hub/components/event-table';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { DurationText } from '@/features/ux-kit/duration-text';
import { Section } from '@/features/ux-kit/page-layout';
import { useCalendarPreference } from '@/lib/dates';
import type { DowntimeFilters } from '../model/downtime-filters';
import { formatCount } from '../model/kpi-display';
import { drillEventQuery, type DrillSelection } from '../model/reason-drill';
import { drillHelp } from '../model/reason-help';

export interface DrillEventsProps {
  filters: DowntimeFilters;
  selection: DrillSelection;
  onDismiss: () => void;
  /** the page's Code dialog; offered on uncoded stops to event writers only (page 15 ruling 20) */
  onCode?: (event: ProductionEventView) => void;
}

/**
 * Drill-through of a Pareto bar (AN01; page 15 rulings 19, 20, 26): the downtime events of the same units, window and
 * schedule class, coded in the bar's subtree, in the report card look with its visible title "Stops · <reason>", the
 * bar's figure, "Close list" and one help button; the shared stop list (page 14's columns, stacked on phones), 20 per
 * keyset page, with Code on uncoded stops for event writers. A row opens the event page, Back returns here.
 */
export function DrillEvents({ filters, selection, onDismiss, onCode }: DrillEventsProps) {
  const env = useEventHubEnv();
  const { digits } = useCalendarPreference();
  const { canWriteEvents } = useCapabilities();
  const figure = selection.unit === 'count' ? `${formatCount(selection.group.value, digits)} stops` : <DurationText seconds={selection.group.value} />;
  return (
    <Section
      framed
      title={`Stops · ${selection.label}`}
      titleAside={<span className="text-sm tabular-nums text-muted-foreground" data-testid="drill-figure">{figure}</span>}
      actions={<Button size="sm" variant="ghost" onClick={onDismiss}>Close list</Button>}
      help={drillHelp({ label: selection.label })}
    >
      <div data-testid="drill-events" data-reason-id={selection.reasonId ?? ''}>
        <EventTable
          caption={`Stops coded ${selection.label}`}
          stopList
          query={drillEventQuery(filters, selection.reasonId, env.allReasonCodes)}
          onCode={canWriteEvents ? onCode : undefined}
          testId="drill-event-list"
        />
      </div>
    </Section>
  );
}
