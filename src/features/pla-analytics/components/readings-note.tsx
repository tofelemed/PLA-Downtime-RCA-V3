import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { readingsNoteText, type ReadingsBasis } from '../model/readings-note';

/**
 * The label of OEE on units that declare their losses (owner decision 2026-12-08): their OEE is from the meter
 * readings, their losses stay declared. Nothing when the report has no declared unit.
 */
export function ReadingsNote({ report }: { report: ReadingsBasis | undefined }) {
  const env = useEventHubEnv();
  const text = readingsNoteText(report, env.unitName);
  if (!text) return null;
  return (
    <p className="text-sm text-muted-foreground" data-testid="oee-readings-label">
      {text}
    </p>
  );
}
