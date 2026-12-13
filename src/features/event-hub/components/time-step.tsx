import { useEventHubEnv } from '../use-event-hub-env';
import { IntervalFields } from './interval-fields';
import { StepSection } from './step-section';
import type { StepPartProps } from './step-part';

/** Step 2 "Time · Plant clock (<zone>)": the zone named once from the plant clock; a source-owned interval as labels. */
export function TimeStep({ form, mode, event, overrides }: StepPartProps) {
  const env = useEventHubEnv();
  return (
    <StepSection title="Time" aside={`Plant clock (${env.timezone})`} testId="part-time">
      <IntervalFields form={form} mode={mode} event={event} sourceName={overrides.intervalOwned ? overrides.source : null} />
    </StepSection>
  );
}
