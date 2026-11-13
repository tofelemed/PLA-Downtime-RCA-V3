import type { ProductionEventView } from '@/api/v2/types/events';
import { Section } from '@/features/ux-kit/page-layout';
import { periodsHelp } from '../model/event-detail-help';
import { ImpactedPeriodsList } from './impacted-periods-preview';

/**
 * Page 30 Ask 2 (ruling 23): "Periods this event touches" as a report card beside Attributed losses (was the Periods
 * tab); `#periods` is its anchor, so old `?tab=periods` links scroll here.
 */
export function ImpactedPeriodsCard({ event }: { event: ProductionEventView }) {
  return (
    <Section framed id="periods" title="Periods this event touches" help={periodsHelp()} attributes={{ 'data-testid': 'impacted-periods' }}>
      <ImpactedPeriodsList unitId={event.unitId} from={event.startTime} to={event.endTime ?? event.asOf} />
    </Section>
  );
}
