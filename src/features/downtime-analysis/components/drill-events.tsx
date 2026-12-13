import type { ProductionEventView } from '@/api/v2/types/events';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { EventTable } from '@/features/event-hub/components/event-table';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { ReportCard as SplitHeadCard } from '@/features/pla-analytics/components/report-card';
import { Button } from '@/features/ux-kit/controls/button';
import { DurationText } from '@/features/ux-kit/duration-text';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { DRILL_NOTICE } from '../model/causes-notices';
import type { DowntimeFilters } from '../model/downtime-filters';
import { formatCount } from '../model/kpi-display';
import { drillEventQuery, type DrillSelection } from '../model/reason-drill';

export interface DrillEventsProps {
  filters: DowntimeFilters;
  selection: DrillSelection;
  onDismiss: () => void;
  /** the page's Code dialog; offered on uncoded stops to event writers only (page 15 ruling 20) */
  onCode?: (event: ProductionEventView) => void;
}

/**
 * Drill-through of a reason (AN01; owner 13 Dec 2026): the downtime events of the same units, window and schedule class,
 * coded in the reason's subtree, in the slim card head — the visible title "Stops · <reason>" with the bar's figure, the
 * one "!" (what the list carries, downtime-sme invariant 6) and "Close list"; no "?" (no formula). The shared stop list,
 * keyset pages, with Code on uncoded stops for event writers. A row opens the event page, Back returns here.
 */
export function DrillEvents({ filters, selection, onDismiss, onCode }: DrillEventsProps) {
  const env = useEventHubEnv();
  const { digits } = useNumberFormat();
  const { canWriteEvents } = useCapabilities();
  const figure = selection.unit === 'count' ? `${formatCount(selection.group.value, digits)} stops` : <DurationText seconds={selection.group.value} />;
  return (
    <SplitHeadCard
      title={`Stops · ${selection.label}`}
      splitHead
      badge={<span className="text-sm tabular-nums text-muted-foreground" data-testid="drill-figure">{figure}</span>}
      titleAside={<WarnGlyph text={DRILL_NOTICE} testId="drill-notice" />}
      actions={<Button size="sm" variant="secondary" onClick={onDismiss}>Close list</Button>}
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
    </SplitHeadCard>
  );
}
